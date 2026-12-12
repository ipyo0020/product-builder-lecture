import {validNumbers} from '../../app/lottery.js';

export {default as instructions} from './MongMong_System_Prompt_V4.1_FINAL.js';

const text = {type:'string'};
const choice = (...values) => ({type:'string',enum:values});
const object = properties => ({
  type:'object',properties,required:Object.keys(properties),additionalProperties:false
});
const array = items => ({type:'array',items});
const integer = {type:'integer'};

export const reportSchema = object({
  status:choice('ok','needs_clarification','out_of_scope','safety_response','error'),
  request_type:choice('initial','lucky_numbers'),
  locale:text,
  title:text,
  summary:text,
  dream_type:text,
  interpretation:text,
  symbols:array(object({name:text,keyword_en:text,context:text,meaning:text})),
  traditional_interpretation:text,
  scenario_interpretations:array(object({scenario:text,interpretation:text})),
  psychological_interpretation:text,
  life_areas:array(object({category:text,interpretation:text})),
  daily_message:text,
  lucky_numbers:object({
    status:choice('locked','complete','disabled','unavailable'),
    game:text,
    main_numbers:array(integer),
    special_numbers:array(integer),
    generation_summary:text,
    explanations:array(object({
      number:integer,group:choice('main','special'),symbol:text,reason:text,
      method:choice('traditional','transformed','symbolic','derived'),
      source_id:text,source_title:text,original_number:{type:['integer','null']}
    }))
  }),
  disclaimer:text,
  notice:text
});

export const publicFields = {
  public_safety:choice('safe','withhold'),
  public_dream_title:text,public_dream_keywords:array(text),
  public_dream_summary:text,public_interpretation_summary:text
};
export const cardReportSchema=object({...reportSchema.properties,...publicFields});

function matches(value,schema) {
  if (schema.type==='object') {
    return value && typeof value==='object' && !Array.isArray(value) &&
      Object.keys(value).length===schema.required.length &&
      schema.required.every(key=>Object.hasOwn(value,key) && matches(value[key],schema.properties[key]));
  }
  if (schema.type==='array') return Array.isArray(value) && value.every(item=>matches(item,schema.items));
  if (schema.type==='string') return typeof value==='string' && (!schema.enum || schema.enum.includes(value));
  return Number.isInteger(value) || (Array.isArray(schema.type) && value===null);
}

export const isReport = report => matches(report,reportSchema);

const scopeNotice = {
  ko:'몽몽이는 꿈 해몽을 도와드려요. 꿈 이야기나 꿈에 나온 상징을 알려주세요.',
  en:'Mongmong can help interpret your dreams. Tell me a dream or a symbol from it.',
  ja:'夢の内容や夢に出てきたシンボルを教えてください。',
  zh:'请告诉我你的梦，或梦中出现的一个象征。',
  es:'Cuéntame un sueño o un símbolo que haya aparecido en él.',
  fr:'Racontez-moi un rêve ou un symbole qui y est apparu.',
  de:'Erzähle mir einen Traum oder nenne ein Symbol daraus.',
  pt:'Conte-me um sonho ou um símbolo que apareceu nele.'
};

export function parseReport(response,{type,locale,game,rule,proposal}={}) {
  if (!response || typeof response.status!=='string') throw Error('invalid_response_output');
  if (response.status!=='completed') throw Error('incomplete');
  if (!Array.isArray(response.output)) throw Error('invalid_response_output');
  const messages=response.output.filter(item=>item?.type==='message');
  if (messages.some(item=>!Array.isArray(item.content))) throw Error('invalid_response_output');
  const content=messages.flatMap(item=>item.content);
  if (content.some(item=>item?.type==='refusal')) throw Error('refused');
  const text=content.filter(item=>item?.type==='output_text' && typeof item.text==='string')
    .map(item=>item.text).join('');
  if (!text.trim()) throw Error('invalid_missing_output_text');
  const report=JSON.parse(text);
  if (proposal && report?.request_type==='initial') {
    for (const field of Object.keys(publicFields)) {
      proposal[field]=report[field];
      delete report[field];
    }
  }
  if (report?.request_type==='initial') {
    report.lucky_numbers={status:'disabled',game:'',main_numbers:[],special_numbers:[],
      generation_summary:'',explanations:[]};
  }
  if (!isReport(report)) throw Error('invalid_report_shape');
  if (type && report.request_type!==type) throw Error('invalid_request_type');
  if (locale && report.locale!==locale) throw Error('invalid_locale');

  if (report.status==='out_of_scope') {
    const {status,request_type,locale,notice,lucky_numbers,...details}=report;
    for (const [key,value] of Object.entries(details)) details[key]=Array.isArray(value) ? [] : '';
    return {
      ...details,status,request_type,locale,
      notice:Object.hasOwn(scopeNotice,locale)?scopeNotice[locale]:scopeNotice.en,
      lucky_numbers:{status:'disabled',game:'',main_numbers:[],special_numbers:[],
        generation_summary:'',explanations:[]}
    };
  }

  const {lucky_numbers:lucky} = report;
  if (report.request_type==='initial' || report.status!=='ok') {
    if (lucky.main_numbers.length || lucky.special_numbers.length || lucky.explanations.length ||
        lucky.status==='complete') throw Error('invalid_locked_numbers');
    if (report.request_type==='initial' && report.status==='ok' &&
        (!['disabled','locked'].includes(lucky.status) || report.scenario_interpretations.length<3 ||
         report.scenario_interpretations.length>5 || report.symbols.length>5 ||
         report.life_areas.length>3)) throw Error('invalid_initial_report_limits');
    return report;
  }

  const {main_numbers:main,special_numbers:special,explanations} = lucky;
  const specialCount = rule?.special==='ball' ? 1 : 0;
  if (!rule || lucky.status!=='complete' || report.scenario_interpretations.length ||
      !validNumbers(main,rule.count,rule.max) || !validNumbers(special,specialCount,rule.specialMax) ||
      explanations.length!==main.length+special.length) throw Error('invalid_lucky_number_rules');

  for (const [group,numbers] of [['main',main],['special',special]]) {
    for (const number of numbers) {
      const reasons = explanations.filter(item=>item.group===group && item.number===number);
      if (reasons.length!==1) throw Error('invalid_number_explanations');
      const reason = reasons[0];
      if (!['symbolic','derived'].includes(reason.method) ||
          reason.source_id!==`mongmong_${reason.method}_v4` ||
          reason.source_title!=='' || reason.original_number!==null ||
          !reason.symbol.trim() || !reason.reason.trim()) throw Error('invalid_number_explanations');
    }
  }

  lucky.game=game;
  main.sort((left,right)=>left-right);
  return report;
}
