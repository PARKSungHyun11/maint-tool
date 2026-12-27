import React from 'react';
import {formatDuration,formatTypedHHMM,nextDayMinutes,parseHHMM} from '../lib/core.js';

export default function TimeCalculator({s,dispatch,Button,keyStyles,displayStyle,toolbar}) {
  const entry=s.input?parseHHMM(s.input):0;
  // Right after an operator the big number shows the running total (like a phone calculator), not a second 0:00.
  const waiting=s.total!==null && s.input==='' && s.result===null;
  const value=s.result!==null?s.result:waiting?s.total:entry===null?null:entry*s.sign;
  const placeholder=s.input==='' && s.result===null && s.total===null;
  const digit=d=><Button key={d} label={d} action={{type:'digit',d}} dispatch={dispatch} {...keyStyles.number}/>;
  // Keep the full entered chain visible during entry and after = so mechanics can verify every leg.
  const chain=s.total!==null?(s.terms?.length?s.terms.join(' '):`${formatDuration(s.total)} ${s.op==='-'?'−':'+'}`):s.result!==null&&s.expr&&s.expr!==formatDuration(s.result)?s.expr:null;
  const subtotal=!waiting&&s.total!==null&&s.terms?.length>2?formatDuration(s.total):null;
  const nextDay=nextDayMinutes(s.result);
  return <div className="calc-layout time-calculator">
    <div className="calc-display time-display" data-tour="calc-display" style={displayStyle}>
      <div>
        {toolbar}
        <div className="time-expression calc-expression">{chain}</div>
      </div>
      <div className="calc-readout" style={{display:'flex',flexDirection:'column',alignItems:'flex-end'}}>
        {subtotal&&<div style={{fontSize:17,fontWeight:700,color:'var(--text-muted)',lineHeight:1.4,fontVariantNumeric:'tabular-nums'}}>= {subtotal}</div>}
        <output className={s.result!==null?"is-result":undefined} role="status" aria-live="polite" aria-atomic="true" data-placeholder={placeholder} style={{color:placeholder?'var(--text-subtle)':value<0?'var(--danger)':'var(--text-black)',fontVariantNumeric:'tabular-nums'}}>{value===null?'Invalid input':s.result===null&&s.input?formatTypedHHMM(s.input,s.sign):formatDuration(value)}</output>
        {nextDay!==null&&<div className="time-next-day">+24h = {formatDuration(nextDay)}</div>}
      </div>
    </div>
    <div className="calc-keypad time-keypad" role="group" aria-label="Time calculator keypad">
      <Button label="AC" ariaLabel="Clear calculation" action={{type:'clear'}} dispatch={dispatch} {...keyStyles.clear} gridColumn="span 2"/>
      <Button label="⌫" ariaLabel="Backspace" action={{type:'back'}} dispatch={dispatch} {...keyStyles.back} gridColumn="span 2"/>
      {[[['7','8','9'], '−', 'Subtract duration', '-'], [['4','5','6'], '+', 'Add duration', '+']].map(([digits, label, ariaLabel, op]) => (
        <React.Fragment key={op}>
          {digits.map(digit)}
          <Button label={label} ariaLabel={ariaLabel} action={{type:'op',op}} dispatch={dispatch} {...keyStyles.operator}/>
        </React.Fragment>
      ))}
      {['1','2','3'].map(digit)}
      <Button label="=" ariaLabel="Calculate duration" action={{type:'equals'}} dispatch={dispatch} {...keyStyles.equals} gridRow="span 2"/>
      <Button label="0" action={{type:'digit',d:'0'}} dispatch={dispatch} {...keyStyles.number} gridColumn="span 3"/>
    </div>
  </div>;
}
