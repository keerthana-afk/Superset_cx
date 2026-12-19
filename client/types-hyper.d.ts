// types/hypher.d.ts or src/declarations.d.ts
declare module "hypher" {
  export default class Hypher {
    constructor(language: any);
    hyphenate(word: string): string[];
  }
}

declare module "hyphenation.en-us" {
  const english: any;
  export default english;
}
