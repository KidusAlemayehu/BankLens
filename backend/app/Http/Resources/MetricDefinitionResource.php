<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MetricDefinitionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'category' => $this->category,
            'unit_type' => $this->unit_type,
            'formula_description' => $this->formula_description,
            'definition_notes' => $this->definition_notes,
            'is_derived' => $this->is_derived,
            'higher_is_better' => $this->higher_is_better,
            'display_order' => $this->display_order,
        ];
    }
}
