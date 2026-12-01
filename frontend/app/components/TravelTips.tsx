type TravelTipsProps = {
    tips?: string[];
};

export default function TravelTips({
    tips = [],
}: TravelTipsProps) {
    if (!tips || tips.length === 0) {
        return null;
    }

    return (
        <section className="mt-6 rounded-2xl border border-amber-900/40 bg-stone-900 p-6 sm:p-8">
            <h3 className="text-2xl font-bold">
                💡 Travel tips
            </h3>

            <ul className="mt-5 space-y-3">
                {tips.map((tip, index) => (
                    <li
                        key={index}
                        className="rounded-xl bg-stone-950 p-4 text-amber-100/80"
                    >
                        {tip}
                    </li>
                ))}
            </ul>
        </section>
    );
}