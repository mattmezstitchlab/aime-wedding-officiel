import supabase from './db-client.js';
import { normalizeCockpit } from '../src/lib/cockpitConfig.js';
const KEY = 'cockpit-v1';
export async function readCockpit() {
  const {data,error} = await supabase.from('launch_settings').select('dates').eq('key',KEY).maybeSingle();
  if (error) throw error;
  return normalizeCockpit(data?.dates);
}
export async function saveCockpit(value, actor) {
  const config = normalizeCockpit(value);
  const {error} = await supabase.from('launch_settings').upsert({key:KEY,dates:config,updated_at:new Date().toISOString(),updated_by:String(actor||'admin').slice(0,120)},{onConflict:'key'});
  if(error) throw error;
  return config;
}
