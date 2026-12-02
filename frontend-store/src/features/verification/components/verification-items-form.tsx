"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProducts } from "@/features/products/hooks/use-products";

export interface VerificationItemInput {
  productId: string;
  expectedQuantity: number;
  countedQuantity: number;
  notes?: string;
}

export function VerificationItemsForm({
  value,
  onChange,
}: {
  value: VerificationItemInput[];
  onChange: (items: VerificationItemInput[]) => void;
}) {
  const { data } = useProducts({ limit: 200 });
  const products = data?.data ?? [];

  const addItem = () => {
    onChange([...value, { productId: "", expectedQuantity: 0, countedQuantity: 0, notes: "" }]);
  };

  const updateItem = (index: number, patch: Partial<VerificationItemInput>) => {
    onChange(value.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };

  const removeItem = (index: number) => {
    onChange(value.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>Verification items</Label>
        <Button type="button" variant="outline" size="sm" onClick={addItem}>
          <Plus className="size-4" />
          Add item
        </Button>
      </div>

      {value.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          Add products to verify their physical stock count.
        </p>
      ) : (
        <div className="space-y-3">
          {value.map((item, index) => (
            <div key={index} className="grid gap-3 rounded-lg border p-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <Label className="text-xs">Product</Label>
                <Select
                  value={item.productId}
                  onValueChange={(productId) => updateItem(index, { productId })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Label className="text-xs">Expected</Label>
                <Input
                  type="number"
                  value={item.expectedQuantity}
                  onChange={(event) =>
                    updateItem(index, { expectedQuantity: Number(event.target.value) })
                  }
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-xs">Counted</Label>
                <Input
                  type="number"
                  value={item.countedQuantity}
                  onChange={(event) =>
                    updateItem(index, { countedQuantity: Number(event.target.value) })
                  }
                />
              </div>
              <div className="md:col-span-3">
                <Label className="text-xs">Notes</Label>
                <Input
                  value={item.notes ?? ""}
                  onChange={(event) => updateItem(index, { notes: event.target.value })}
                />
              </div>
              <div className="flex items-end md:col-span-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => removeItem(index)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}