import React from "react";
import { ProsePage } from "@site/src/new-site/prose-page";

import BenchmarkContent from "@site/src/pages/calculator/benchmark/benchmark.md";

export default function CalculatorBenchmark() {
    return (
        <ProsePage
            metaTitle="Benchmark Methodology | OpenPanel"
            description="How much RAM, CPU and disk OpenPanel 2.0.40 uses per account and per WordPress site: test setup, results at idle and under load, and what was not tested."
            image="/img/og/calculator/benchmark.png"
            activePage="calculator-benchmark"
            crumb="Resource calculator"
            title="Benchmark Methodology & Raw Results"
        >
            <BenchmarkContent />
        </ProsePage>
    );
}
