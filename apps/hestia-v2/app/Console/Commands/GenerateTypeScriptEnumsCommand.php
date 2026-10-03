<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use ReflectionEnum;

class GenerateTypeScriptEnumsCommand extends Command
{
    protected $signature = 'enums:generate';

    protected $description = 'Generate TypeScript enums from PHP enums in app/Enums/';

    public function handle(): int
    {
        $enumsPath = app_path('Enums');
        $outputPath = resource_path('js/enums');

        if (! is_dir($outputPath)) {
            mkdir($outputPath, 0755, true);
        }

        $files = glob("{$enumsPath}/*.php");

        if (empty($files)) {
            $this->warn('No enums found in app/Enums/.');

            return self::SUCCESS;
        }

        $exports = [];

        foreach ($files as $file) {
            $enumName = basename($file, '.php');
            $enumClass = "App\\Enums\\{$enumName}";

            if (! enum_exists($enumClass)) {
                continue;
            }

            $reflection = new ReflectionEnum($enumClass);
            $cases = $reflection->getCases();
            $isBacked = $reflection->isBacked();

            $lines = [];
            $lines[] = "// Auto-generated from {$enumClass} — do not edit. Run: php artisan enums:generate";
            $lines[] = "export const {$enumName} = {";

            foreach ($cases as $case) {
                $value = $isBacked
                    ? json_encode($case->getBackingValue())
                    : json_encode($case->getName());

                $lines[] = "    {$case->getName()}: {$value},";
            }

            $lines[] = '} as const;';
            $lines[] = '';
            $lines[] = "export type {$enumName} = typeof {$enumName}[keyof typeof {$enumName}];";
            $lines[] = '';

            file_put_contents("{$outputPath}/{$enumName}.ts", implode("\n", $lines));

            $exports[] = $enumName;
            $this->line("  <fg=green>Generated</> {$enumName}.ts");
        }

        $barrelLines = array_map(fn ($name) => "export * from './{$name}';", $exports);
        file_put_contents("{$outputPath}/index.ts", implode("\n", $barrelLines)."\n");

        $this->info('TypeScript enums generated successfully.');

        return self::SUCCESS;
    }
}
