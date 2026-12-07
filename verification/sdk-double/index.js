export const fetch = (...args) => globalThis.mockFetch(...args)
export const db = {update:()=>({set:()=>({where:()=>({run:async()=>{if(globalThis.failWrite)throw Error('disk unavailable')}})})})}
export const api = {answerInlineQuery:async()=>{}}
export class BotApiError extends Error {}
