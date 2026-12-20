/**
 * Field sizes for the cards the assistant shows inside the chat (transaction, plan, rule). They are small
 * cards in a conversation, so the form-page field height (58px) is far too big: 44px on phones (a touch
 * target), 40px from tablets up, with the smaller text a card needs.
 */
export const CHAT_CARD_FIELDS =
  "**:data-[slot=input]:h-11! md:**:data-[slot=input]:h-10! **:data-[slot=select-trigger]:h-11! md:**:data-[slot=select-trigger]:h-10! **:data-[slot=input]:px-3 **:data-[slot=select-trigger]:px-3 **:data-[slot=label]:text-xs **:data-[slot=label]:font-medium **:data-[slot=label]:text-muted-foreground";
