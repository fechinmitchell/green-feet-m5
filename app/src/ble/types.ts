export type Found = { id: string; name: string; handle?: any };
export type Link = {
  readText(uuid: string): Promise<string>;
  monitor(uuid: string, cb: (v: DataView) => void): () => void;
  write(uuid: string, text: string): Promise<void>;
  onDisconnect(cb: () => void): () => void;
  close(): void;
};
