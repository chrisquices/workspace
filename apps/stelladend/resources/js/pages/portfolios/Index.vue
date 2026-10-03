<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { Page, PageSection, PageSectionContent, PageSectionHeading, PageSectionHeadingTitle } from 'escore-packages/ui/page';
import { Button } from 'escore-packages/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from 'escore-packages/ui/empty';
import { Card, CardContent } from 'escore-packages/ui/card';
import CreatePortfolioDialog from '@/pages/portfolios/partials/CreatePortfolioDialog.vue';
</script>

<template>
    <Head title="Portfolios" />

    <Page>

        <!-- Portfolios Page -->
        <PageSection>
            <PageSectionHeading>
                <PageSectionHeadingTitle>
                    Portfolios
                </PageSectionHeadingTitle>
            </PageSectionHeading>

            <!-- Empty State -->
            <PageSectionContent>
                <Card class="shadow-none">
                    <CardContent>

                        <!-- No portfolios available -->
                        <Empty>
                            <EmptyHeader>
                                <EmptyTitle>No portfolios available</EmptyTitle>
                                <EmptyDescription>Create your first portfolio to get started.</EmptyDescription>
                            </EmptyHeader>

                            <EmptyContent>

                                <!-- Create Portfolio -->
                                <CreatePortfolioDialog>
                                    <Button type="button" size="default" variant="primary">
                                        Create Portfolio
                                    </Button>
                                </CreatePortfolioDialog>
                            </EmptyContent>
                        </Empty>
                    </CardContent>
                </Card>
            </PageSectionContent>
        </PageSection>
    </Page>
</template>
