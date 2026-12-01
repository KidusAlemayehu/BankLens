<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\MetricDefinitionResource;
use App\Models\MetricDefinition;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MetricController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        $definitions = MetricDefinition::orderBy('display_order')->get();

        return MetricDefinitionResource::collection($definitions);
    }
}
