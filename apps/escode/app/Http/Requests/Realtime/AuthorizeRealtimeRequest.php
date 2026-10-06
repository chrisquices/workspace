<?php

namespace App\Http\Requests\Realtime;

use Illuminate\Foundation\Http\FormRequest;

class AuthorizeRealtimeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $origin = $this->header('Origin');

        return in_array($this->server('REMOTE_ADDR'), ['127.0.0.1', '::1'], true)
            && ($origin === null || parse_url($origin, PHP_URL_HOST) === $this->getHost())
            && ($this->isMethod('GET') || $this->session()->get('opencode.realtime') === true);
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        if ($this->isMethod('GET')) {
            return [];
        }

        $socket_id = ['required', 'string', 'regex:/^\d+\.\d+$/'];
        $channel_name = ['required', 'string', 'regex:/^private-opencode\.(control|session\.ses_[a-zA-Z0-9]+)$/'];

        return [
            'socket_id' => $socket_id,
            'channel_name' => $channel_name,
        ];
    }
}
