<script lang="ts">
    // FIX: Replace 'export let' with the '$props()' rune for defining component props.
    const { src, file } = $props<{
        src: string;
        file: { name: string; mimeType: string | null };
    }>();

    // Local state to hold the fetched content
    let content: string | null = $state(null); // Explicitly use $state
    let isLoading = $state(true);
    let error: string | null = $state(null);

    /**
     * Function to fetch the text content from the provided URL.
     */
    async function loadTextContent() {
        // Reset state for a new fetch
        error = null;
        isLoading = true;
        content = null;

        if (!src) {
            error = 'No source URL provided.';
            isLoading = false;
            return;
        }

        try {
            const response = await fetch(src);

            if (!response.ok) {
                // Handle HTTP errors (e.g., 404 Not Found, 500 Server Error)
                throw new Error(`Failed to fetch file: HTTP ${response.status}`);
            }

            // Read the response body as plain text
            content = await response.text();
        } catch (e) {
            console.error('Error fetching text file:', e);
            // Display a user-friendly error message
            // Ensure 'e' is treated as an Error object to access 'message' safely
            error = `Could not load file content: ${(e as Error).message}`;
        } finally {
            isLoading = false;
        }
    }

    // Svelte 5 Runes for reactivity:
    // $effect ensures loadTextContent runs whenever the 'src' URL changes.
    // Note: The dependency array ([src]) is optional in Svelte 5,
    // as the effect will track it automatically, but keeping it makes the dependency explicit.
    $effect(() => {
        // Must be called with only the function argument
        loadTextContent();
    });
</script>

<div class="bg-red-200 w-full">
    <p>PreviewTxt.svelte</p>
</div>
<!--<div class="overflow-hidden rounded-xl p-4 bg-card backdrop-blur-sm max-h-[90vh] w-full max-w-xl">-->

<!--	{#if isLoading}-->
<!--		<div class="p-6 text-center text-card-text italic">-->
<!--			Loading text content for **{file.name}**...-->
<!--		</div>-->

<!--	{:else if error}-->
<!--		<div class="p-6 text-red-500 font-semibold text-center">-->
<!--			🚨 {error}-->
<!--		</div>-->

<!--	{:else if content === null || content.trim() === ''}-->
<!--		<div class="p-6 text-card-text italic text-center">-->
<!--			File appears to be empty or content could not be displayed.-->
<!--		</div>-->

<!--	{:else}-->
<!--    <pre-->
<!--			class="max-w-full max-h-[90vh] overflow-auto select-text text-card-text"-->
<!--			aria-label={`Preview of ${file.name}`}-->
<!--		>{content}</pre>-->

<!--	{/if}-->
<!--</div>-->
