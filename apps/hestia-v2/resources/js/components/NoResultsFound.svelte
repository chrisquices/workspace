<script lang="ts">
    void [CircleQuestionMarkIcon, Empty];

    import CircleQuestionMarkIcon from '@lucide/svelte/icons/circle-question-mark';
    import * as Empty from '@/components/ui/empty';

</script>

<div class="h-full w-full flex items-center justify-center col-span-full text-text-muted">
    <Empty.Root>
        <Empty.Header>
            <Empty.Media>
                <CircleQuestionMarkIcon />
            </Empty.Media>
            <Empty.Title>No results found</Empty.Title>
        </Empty.Header>
    </Empty.Root>
</div>
