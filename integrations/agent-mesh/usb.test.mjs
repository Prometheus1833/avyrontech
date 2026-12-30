import {checkAndroid} from './host.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const bindings = [
  {device:'AVY-LENOVO-CONTROL', model:'TB373FU', serial:'tablet'},
  {device:'AVY-REDMI-CONTROL', model:'22011119UY', serial:'phone'}
];
const parents=[{serial:'tablet',vid:'17EF'},{serial:'phone',vid:'2717'}];
function probe(fault='', serials=['phone','tablet']){
  let lists=0;
  const policy={adb:resolve('adb.exe'), serials, bindings:bindings.filter(b=>serials.includes(b.serial)).map(b=>({...b}))};
  if(fault==='swap') policy.bindings.reverse().forEach((b,i)=>b.serial=bindings[i].serial);
  const call=(_,args)=>{
    const [option,id,op,,prop]=args.slice(4);
    if(option==='devices'){
      lists++;
      return 'List of devices attached\n'+bindings.map((b,i)=>b.serial+' '+
        (fault==='offline' && i ? 'offline':'device')+' model:'+b.model+' transport_id:'+
        (fault==='duplicate'?1:(fault==='reconnect' && lists>1?10:1)+i)).join('\n');
    }
    assert.equal(option,'-t');
    const i=Number(id)-1, b=bindings[i];
    if(op==='get-state')return 'device';
    if(op==='get-serialno')return fault==='wrong-id'?bindings[1-i].serial:b.serial;
    if(prop==='ro.product.model')return fault==='wrong-model'?bindings[1-i].model:b.model;
    if(prop==='ro.product.manufacturer')return i?'Xiaomi':'LENOVO';
    if(prop==='sys.usb.state')return 'mtp,adb';
    throw Error('unexpected command');
  };
  return checkAndroid(policy,call,()=>fault==='missing'?parents.slice(0,1):parents);
}
assert.equal(probe().ready,2);
assert.equal(probe('', ['tablet']).ready,1);
assert.equal(probe('', ['phone']).ready,1);
for(const fault of ['swap','wrong-id','wrong-model','missing','duplicate','offline','reconnect']){
  assert.throws(()=>probe(fault), /usb_unavailable/);
}
console.log('10 USB regression checks passed');

