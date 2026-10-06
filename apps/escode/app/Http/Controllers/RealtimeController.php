<?php

namespace App\Http\Controllers;

use App\Http\Requests\Realtime\AuthorizeRealtimeRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Cache;

class RealtimeController extends Controller
{
    public function configuration(AuthorizeRealtimeRequest $request): JsonResponse
    {
        $request->session()->put(key: 'opencode.realtime', value: true);
        $connection = config('broadcasting.connections.reverb');

        return response()->json(data: [
            'native' => (bool) config('nativephp-internal.running'),
            'key' => $connection['key'],
            'host' => $connection['options']['host'],
            'port' => $connection['options']['port'],
            'scheme' => $connection['options']['scheme'],
            'csrfToken' => csrf_token(),
            'health' => Cache::get(key: 'opencode.realtime.health'),
        ]);
    }

    public function authorizeChannel(AuthorizeRealtimeRequest $request): JsonResponse
    {
        $input = $request->validated();

        // Escode is a local single-user app. Its web session grants the same
        // conversation access as its HTTP routes; it has no Laravel User login.
        $broadcaster = Broadcast::connection(name: 'reverb');
        $result = $broadcaster->getPusher()->authorizeChannel(channel: $input['channel_name'], socket_id: $input['socket_id']);

        $authorization = json_decode($result, true, flags: JSON_THROW_ON_ERROR);
        $authorization['health'] = Cache::get(key: 'opencode.realtime.health');

        return response()->json(data: $authorization);
    }

}
