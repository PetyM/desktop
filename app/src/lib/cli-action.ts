export type CLIAction =
  | {
      readonly kind: 'open-repository'
      readonly path: string
    }
  | {
      readonly kind: 'clone-url'
      readonly url: string
      readonly branch?: string
    }
  | {
      readonly kind: 'review'
      readonly paths: ReadonlyArray<string>
    }
