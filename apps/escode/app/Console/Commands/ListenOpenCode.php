<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ListenOpenCode extends Command
{
    protected $signature = 'opencode:listen';

    protected $description = 'Relay OpenCode SSE updates to Reverb or the NativePHP event bridge';

    private bool $stopping = false;

    private int $retryDelay = 1;

    private string $epoch = '';

    /** @var array<string, int> */
    private array $sequences = [];

    /** @var array<string, list<array<string, mixed>>> */
    private array $pending = [];

    private int $pendingBytes = 0;

    public function handle(): int
    {

        // An OS lock has no lease to expire while a stream is healthy, and is
        // released even after a crash. Desktop storage is isolated from web.
        $lock = fopen(storage_path('framework/opencode-listener.lock'), 'c');
        if ($lock === false || ! flock($lock, LOCK_EX | LOCK_NB)) {
            $this->error('An OpenCode listener is already running for this application.');

            return self::FAILURE;
        }

        if (extension_loaded('pcntl')) {
            $this->trap([SIGTERM, SIGINT], function (): void {
                $this->stopping = true;
            });
        }

        try {
            while (! $this->stopping) {
                $this->epoch = (string) Str::uuid();
                $this->sequences = [];
                $this->pending = [];
                $this->pendingBytes = 0;
                try {
                    $this->stream();
                } catch (Throwable) {

                    // Never log upstream URLs, credentials, or conversation data.
                    $this->warn('Realtime disconnected. Check OpenCode service, Reverb, and OPENCODE_SERVICE_FILE; reconnecting.');
                }

                Cache::forget('opencode.realtime.health');
                try {
                    $this->publish(null, [[
                        'type' => 'connection',
                        'connected' => false,
                    ]]);
                } catch (Throwable) {

                    // Clients also detect a missing relay heartbeat.
                }

                for ($wait = 0; $wait < $this->retryDelay * 10 && ! $this->stopping; $wait++) {
                    usleep(100_000);
                }
                $this->retryDelay = min(30, $this->retryDelay * 2);
            }
        } finally {
            Cache::forget('opencode.realtime.health');
            flock($lock, LOCK_UN);
            fclose($lock);
        }

        return self::SUCCESS;
    }

    private function stream(): void
    {
        $home = config('services.opencode.home');
        $state = config('services.opencode.state_home') ?: $home.'/.local/state';
        $file = config('services.opencode.service_file') ?: $state.'/opencode/service.json';
        if (! is_readable($file)) {
            throw new RuntimeException('OpenCode service registration is unavailable.');
        }
        $registration = file_get_contents($file);
        if ($registration === false) {
            throw new RuntimeException('Unable to read OpenCode service registration.');
        }
        $service = json_decode($registration, true, flags: JSON_THROW_ON_ERROR);
        $url = $service['url'] ?? '';
        if (! is_string($url) || ! in_array(parse_url($url, PHP_URL_SCHEME), ['http', 'https'], true)) {
            throw new RuntimeException('OpenCode service registration is invalid.');
        }

        $buffer = '';
        $connected = false;
        $receivedAt = microtime(true);
        $flushedAt = $receivedAt;
        $heartbeatAt = $receivedAt;
        $seen = [];
        $curl = curl_init(rtrim($url, '/').'/api/event');
        $multi = curl_multi_init();
        curl_setopt_array($curl, [
            CURLOPT_HTTPHEADER => ['Accept: text/event-stream', 'Cache-Control: no-cache'],
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_HTTPAUTH => CURLAUTH_BASIC,
            CURLOPT_USERPWD => 'opencode:'.($service['password'] ?? ''),
            CURLOPT_WRITEFUNCTION => function ($handle, string $chunk) use (&$buffer, &$connected, &$receivedAt, &$seen): int {
                $receivedAt = microtime(true);
                $buffer .= $chunk;
                if (strlen($buffer) > 2_000_000) {
                    throw new RuntimeException('OpenCode event exceeds the stream buffer limit.');
                }
                while (preg_match('/\r?\n\r?\n/', $buffer, $match, PREG_OFFSET_CAPTURE)) {
                    $end = $match[0][1];
                    $frame = substr($buffer, 0, $end);
                    $buffer = substr($buffer, $end + strlen($match[0][0]));
                    $data = [];
                    foreach (explode("\n", $frame) as $line) {
                        if (str_starts_with($line, 'data:')) {
                            $data[] = ltrim(substr(rtrim($line, "\r"), 5), ' ');
                        }
                    }
                    if ($data === []) {
                        continue;
                    }
                    $event = json_decode(implode("\n", $data), true, flags: JSON_THROW_ON_ERROR);
                    $type = $event['type'] ?? '';
                    if ($type === 'server.connected') {
                        $connected = true;
                        $this->retryDelay = 1;
                        $this->publish(null, [[
                            'type' => 'connection',
                            'connected' => true,
                        ]]);
                        $this->info('OpenCode event stream connected.');

                        continue;
                    }
                    if (str_starts_with($type, 'server.')) {
                        continue;
                    }
                    $id = $event['id'] ?? null;
                    if ($id !== null && isset($seen[$id])) {
                        continue;
                    }
                    if ($id !== null) {
                        $seen[$id] = true;
                        if (count($seen) > 4096) {
                            array_shift($seen);
                        }
                    }
                    $frameSize = strlen($frame);
                    $body = $event['data'] ?? [];
                    $session = $body['sessionID'] ?? $body['form']['sessionID'] ?? null;
                    if (is_string($session) && preg_match('/^ses_[a-zA-Z0-9]+$/', $session)) {
                        if ($frameSize > 128_000) {
                            $type = 'session.reconcile';
                            $body = [
                                'sessionID' => $session,
                            ];
                        }
                        $this->pendingBytes += min($frameSize, 128_000);
                        $this->pending[$session][] = [
                            'type' => $type,
                            'data' => $body,
                        ];
                    }
                    if (preg_match('/^session\.(created|renamed|metadata\.updated|moved|deleted|inbox\.|execution\.)/', $type)) {
                        $this->pending['control'] = [[
                            'type' => 'metadata',
                        ]];
                    }
                    if ($this->pendingBytes >= 512_000) {
                        $this->flush();
                    }
                }

                return strlen($chunk);
            },
        ]);
        curl_multi_add_handle($multi, $curl);
        try {
            do {
                $result = curl_multi_exec($multi, $running);
                if ($result !== CURLM_OK || microtime(true) - $receivedAt > 45) {
                    throw new RuntimeException('OpenCode stream timed out.');
                }
                if (microtime(true) - $flushedAt >= 0.08) {
                    $this->flush();
                    $flushedAt = microtime(true);
                }
                if ($connected && microtime(true) - $heartbeatAt >= 10) {
                    $this->publish(null, [[
                        'type' => 'connection',
                        'connected' => true,
                    ]]);
                    $heartbeatAt = microtime(true);
                }
                if ($running && ! $this->stopping && curl_multi_select($multi, 0.1) === -1) {
                    usleep(10_000);
                }
            } while ($running && ! $this->stopping);
            $this->flush();
            if (! $this->stopping) {
                throw new RuntimeException('OpenCode stream closed.');
            }
        } finally {
            curl_multi_remove_handle($multi, $curl);
            curl_multi_close($multi);
        }
    }

    private function flush(): void
    {
        foreach ($this->pending as $session => $updates) {
            $this->publish($session === 'control' ? null : $session, $updates);
        }
        $this->pending = [];
        $this->pendingBytes = 0;
    }

    /** @param list<array<string, mixed>> $updates */
    private function publish(?string $session, array $updates): void
    {
        $key = $session ?? 'control';
        $sequence = $this->sequences[$key] = ($this->sequences[$key] ?? 0) + 1;
        $payload = [
            'epoch' => $this->epoch,
            'sequence' => $sequence,
            'conversationId' => $session,
            'updates' => $updates,
        ];

        if (config('nativephp-internal.running')) {

            // Bound IPC delivery so a hung desktop bridge cannot strand the stream.
            Http::baseUrl(config('nativephp-internal.api_url'))
                ->withHeaders([
                    'X-NativePHP-Secret' => config('nativephp-internal.secret'),
                ])
                ->connectTimeout(2)->timeout(3)
                ->post('broadcast', [
                    'event' => 'opencode.updated',
                    'payload' => $payload,
                ])->throw();
        } else {
            $channel = $session === null ? 'opencode.control' : 'opencode.session.'.$session;
            Broadcast::connection('reverb')->broadcast(['private-'.$channel], 'opencode.updated', $payload);
        }

        if ($session === null && isset($updates[0]['connected'])) {
            Cache::put('opencode.realtime.health', [
                'connected' => $updates[0]['connected'],
                'timestamp' => (int) (microtime(true) * 1000),
            ], 35);
        }
    }
}
