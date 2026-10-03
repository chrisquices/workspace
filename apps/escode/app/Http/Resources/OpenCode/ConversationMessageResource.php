<?php

namespace App\Http\Resources\OpenCode;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Fluent;

class ConversationMessageResource extends JsonResource
{

    /**
     * @param  array<string, mixed>  $resource
     */
    public function __construct(array $resource)
    {
        parent::__construct(new Fluent($resource));
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $id = $this->whenHas('id');
        $type = $this->whenHas('type');
        $time = $this->whenHas('time');
        $text = $this->whenHas('text');
        $content = $this->whenHas('content');
        $files = $this->whenHas('files');
        $agents = $this->whenHas('agents');
        $skills = $this->whenHas('skills');
        $agent = $this->whenHas('agent');
        $model = $this->whenHas('model');
        $status = $this->whenHas('status');
        $outcome = $this->whenHas('outcome');
        $finish = $this->whenHas('finish');
        $error = $this->whenHas('error');
        $retry = $this->whenHas('retry');
        $cost = $this->whenHas('cost');
        $tokens = $this->whenHas('tokens');
        $snapshot = $this->whenHas('snapshot');
        $description = $this->whenHas('description');
        $skill = $this->whenHas('skill');
        $name = $this->whenHas('name');
        $shellID = $this->whenHas('shellID');
        $command = $this->whenHas('command');
        $exit = $this->whenHas('exit');
        $output = $this->whenHas('output');
        $reason = $this->whenHas('reason');
        $summary = $this->whenHas('summary');
        $recent = $this->whenHas('recent');
        $previous = $this->whenHas('previous');
        $projectID = $this->whenHas('projectID');
        $subpath = $this->whenHas('subpath');
        $location = $this->whenHas('location');

        return [
            'id' => $id,
            'type' => $type,
            'time' => $time,
            'text' => $text,
            'content' => $content,
            'files' => $files,
            'agents' => $agents,
            'skills' => $skills,
            'agent' => $agent,
            'model' => $model,
            'status' => $status,
            'outcome' => $outcome,
            'finish' => $finish,
            'error' => $error,
            'retry' => $retry,
            'cost' => $cost,
            'tokens' => $tokens,
            'snapshot' => $snapshot,
            'description' => $description,
            'skill' => $skill,
            'name' => $name,
            'shellID' => $shellID,
            'command' => $command,
            'exit' => $exit,
            'output' => $output,
            'reason' => $reason,
            'summary' => $summary,
            'recent' => $recent,
            'previous' => $previous,
            'projectID' => $projectID,
            'subpath' => $subpath,
            'location' => $location,
        ];
    }
}
