type TripSummaryProps = {
    destination: string;
    summary?: string;
    totalBudget: number;
};

export default function TripSummary({
    destination,
    summary,
    totalBudget,
}: TripSummaryProps) {
    return (
        <section className="rounded-2xl border border-amber-900/40 bg-stone-900 p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row">
                <div>
                    <p className="text-sm font-medium text-amber-400">
                        YOUR AI-GENERATED TRIP
                    </p>

                    <h2 className="mt-2 text-3xl font-bold">
                        {destination}
                    </h2>
                </div>

                <div className="rounded-xl bg-stone-950 px-5 py-4">
                    <p className="text-xs text-amber-200/40">
                        Estimated total
                    </p>

                    <p className="text-2xl font-bold text-green-400">
                        ₹{totalBudget.toLocaleString("en-IN")}
                    </p>
                </div>
            </div>

            <p className="mt-5 leading-7 text-amber-100/80">
                {summary || "Generating your trip summary..."}
            </p>
        </section>
    );
}
