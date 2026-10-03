<?php

namespace App\Http\Controllers;

use App\Http\Requests\Securities\SearchSecurityRequest;
use App\Http\Resources\SecurityResource;
use App\Services\SecurityService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SecurityController extends Controller
{
    public function __construct(private readonly SecurityService $securityService) {}

    public function search(SearchSecurityRequest $request): AnonymousResourceCollection
    {
        $securitiesRaw = $this->securityService->search(query: $request->validated('query'));

        return SecurityResource::collection($securitiesRaw);
    }
}
