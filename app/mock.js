import {development, settings} from './config.js';
import {games, generate} from './lottery.js';
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
function devOnly() {
  if (!development) throw Error('Test adapter unavailable');
}
export const mockDream = {
  async initial({input, interpret, game}) {
    devOnly();
    await pause(260);
    const result = interpret(input);
    const seed = [input.text, ...input.moods, ...result.tags].join('|');
    return {source:'mock',id:crypto.randomUUID(), input, result, game, entry:game ? generate(games[game],seed) : null,
      createdAt:new Date().toISOString(), question:'', reward:null, status:'', consent:false};
  },
  async reply({session, question, history = [], interpret}) {
    devOnly();
    await pause(330);
    if (!session.reward || session.reward.question !== question) throw Error('Missing reward');
    if (settings.failReply) {
      settings.failReply = false;
      throw Error('Simulated reply failure');
    }
    const previous = history.at(-1);
    const context = previous && /^(and\b|also\b|what about\b|그럼|그러면)/i.test(question) ? previous.question+' '+question : question;
    return interpret(context).slice(0,settings.replyLength);
  }
};
export const testAd = {
  async prepare() {
    devOnly();
    await pause(300);
    return settings.adOutcome;
  },
  complete(question) {
    devOnly();
    return {id:crypto.randomUUID(),question};
  }
};
