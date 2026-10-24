import {RectangleHorizontal, RectangleVertical, Square} from '@lucide/vue';
import type {LibraryItem} from '@/types/library';

export type StudioImageSource = File | LibraryItem;
export const imageExtensions = ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.bmp', '.svg'];

export const projectPresets = [
  {label: 'Portrait', width: 1080, height: 1920, icon: RectangleVertical},
  {label: 'Square', width: 1080, height: 1080, icon: Square},
  {label: 'Landscape', width: 1920, height: 1080, icon: RectangleHorizontal},
  {label: '4:5', width: 1080, height: 1350, icon: RectangleVertical},
];

export type ProjectDimensions = {width: number; height: number};

export type ProjectSettings = ProjectDimensions & {
  background: 'transparent' | 'white' | 'custom';
  color: string;
  format: 'png' | 'jpg';
};

export type StudioProject = ProjectSettings & {
  name: string;
  extension: string;
  layers: {
    name: string;
    file: File;
    url: string;
    image: HTMLImageElement;
  }[];
};
