export function formatGenerationCost(amount: string | null): string {
    if (amount === null) {
        return "Pending";
    }

    const [whole, fraction = ""] = amount.split(".");
    const decimals = fraction.replace(/0+$/, "").padEnd(2, "0");

    return `$${whole}.${decimals}`;
}
