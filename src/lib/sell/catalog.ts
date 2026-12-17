"use client";

import { useEffect, useState } from "react";
import { MODELS_BY_MAKE } from "@/data/models";
import { splitModel } from "@/lib/listing";
import type { Car } from "@/types";

/**
 * Listes dépendantes marque → modèle → version. Les modèles viennent de la
 * liste de référence et des annonces publiées ; les versions, uniquement des
 * annonces publiées (aucune version inventée). Le catalogue est chargé à la
 * demande pour ne pas alourdir la page.
 */
type Index = { models: Map<string, Set<string>>; trims: Map<string, Set<string>> };

let cache: Promise<Index> | null = null;

function loadIndex(): Promise<Index> {
  cache ??= import("@/data/cars").then(({ cars }: { cars: Car[] }) => {
    const models = new Map<string, Set<string>>();
    const trims = new Map<string, Set<string>>();
    for (const car of cars) {
      const { model, trim } = splitModel(car);
      if (!models.has(car.make)) models.set(car.make, new Set());
      models.get(car.make)!.add(model);
      if (trim) {
        const key = `${car.make}|${model}`.toLowerCase();
        if (!trims.has(key)) trims.set(key, new Set());
        trims.get(key)!.add(trim);
      }
    }
    return { models, trims };
  });
  return cache;
}

const sort = (values: Iterable<string>) =>
  [...values].sort((a, b) => a.localeCompare(b, "fr-CA", { numeric: true, sensitivity: "base" }));

export function useVehicleOptions(make: string, model: string) {
  const [index, setIndex] = useState<Index | null>(null);
  useEffect(() => {
    let alive = true;
    void loadIndex().then((i) => alive && setIndex(i));
    return () => {
      alive = false;
    };
  }, []);

  const models = make
    ? sort(new Set([...(MODELS_BY_MAKE[make] ?? []), ...(index?.models.get(make) ?? [])]))
    : [];
  const trims = make && model ? sort(index?.trims.get(`${make}|${model}`.toLowerCase()) ?? []) : [];
  return { models, trims };
}
