import type { Budget, PartialBudget } from "@/lib/types";

type BudgetBreakdownProps = {
    budgetData?: Budget | PartialBudget;
    totalBudget: number;
};

export default function BudgetBreakdown({
    budgetData = {},
    totalBudget,
}: BudgetBreakdownProps) {
    const totalEstimated = Object.values(budgetData ?? {}).reduce(
        (total, value) => total + (Number(value) || 0),
        0
    );

    const safeTotal = totalBudget > 0 ? totalBudget : 1;
    const percentage = Math.min(
        (totalEstimated / safeTotal) * 100,
        100
    );

    return (
        <section className="mt-6 rounded-2xl border border-amber-900/40 bg-stone-900 p-6 sm:p-8">
            <h3 className="text-2xl font-bold">💰 Budget breakdown</h3>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {Object.entries(budgetData).map(([category, amount]) => (
                    <div
                        key={category}
                        className="rounded-xl bg-stone-950 p-4"
                    >
                        <p className="text-sm capitalize text-amber-200/40">
                            {category}
                        </p>

                        <p className="mt-2 text-xl font-bold">
                            ₹{Number(amount).toLocaleString("en-IN")}
                        </p>
                    </div>
                ))}
            </div>

            <div className="mt-5 border-t border-amber-900/40 pt-5">
                <div className="flex items-center justify-between">
                    <span className="font-medium text-amber-200/60">
                        Your budget
                    </span>

                    <span className="font-bold">
                        ₹{totalBudget.toLocaleString("en-IN")}
                    </span>
                </div>

                <div className="mt-3 h-3 overflow-hidden rounded-full bg-stone-800">
                    <div
                        className="h-full rounded-full bg-amber-500 transition-all"
                        style={{ width: `${percentage}%` }}
                    />
                </div>

                <p className="mt-2 text-sm text-amber-200/40">
                    Estimated spending: ₹
                    {totalEstimated.toLocaleString("en-IN")}
                </p>
            </div>
        </section>
    );
}
