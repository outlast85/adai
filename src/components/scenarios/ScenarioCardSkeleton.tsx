'use client';

import { Skeleton, SkeletonText } from '@/components/ui/Skeleton';

export function ScenarioCardSkeleton() {
  return (
    <div className="rounded-xl border-2 border-white/10 bg-white/5 backdrop-blur-sm p-5">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-5 w-20 rounded-full" />
      </div>

      {/* Concept Overview */}
      <SkeletonText lines={2} className="mb-4" />

      {/* Hook */}
      <div className="mb-4">
        <Skeleton className="h-3 w-12 mb-2" />
        <Skeleton className="h-4 w-full" />
      </div>

      {/* Script button placeholder */}
      <div className="mb-4">
        <Skeleton className="h-4 w-28" />
      </div>

      {/* CTA */}
      <div className="pt-3 border-t border-white/10">
        <Skeleton className="h-3 w-24 mb-2" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

export function ScenarioGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <ScenarioCardSkeleton />
      <ScenarioCardSkeleton />
      <ScenarioCardSkeleton />
    </div>
  );
}
