export type Clip = { file: File, seconds: number };

export type Slot = Clip & { id: number, name: string, sources: { src: string }[] };
