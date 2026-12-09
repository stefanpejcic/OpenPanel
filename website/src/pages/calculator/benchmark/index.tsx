import React from "react";
import { ProsePage } from "@site/src/new-site/prose-page";

import BenchmarkContent from "@site/src/pages/calculator/benchmark/benchmark.md";

export default function CalculatorBenchmark() {
    return (
        <ProsePage
            metaTitle="Benchmark Methodology | OpenPanel"
            description="How we benchmarked OpenPanel 2.0 (Podman) resource usage: test setup, the account-creation script used, and the raw opencli docker-collect_stats results."
            image="/img/og/calculator/benchmark.png"
            activePage="calculator-benchmark"
            crumb="Resource calculator"
            title="Benchmark Methodology & Raw Results"
        >
            <BenchmarkContent />
        </ProsePage>
    );
}
