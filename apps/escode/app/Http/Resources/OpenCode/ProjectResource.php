<?php

namespace App\Http\Resources\OpenCode;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Fluent;

class ProjectResource extends JsonResource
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
        $project = $this->resource;

        $id = $this->whenHas('id');
        $name = $this->whenHas('canonical', function () use ($project) {
            return basename(str_replace('\\', '/', $project->canonical));
        });
        $canonical = $this->whenHas('canonical');
        $conversations = $this->whenHas('conversations', function () use ($project, $request) {
            return ConversationResource::collection($project->conversations)->resolve($request);
        });

        return [
            'id' => $id,
            'name' => $name,
            'canonical' => $canonical,
            'conversations' => $conversations,
        ];
    }
}
