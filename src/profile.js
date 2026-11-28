import {themes,styles,validTheme,validStyle} from './personalization.js';
import { PhotoEditor } from './photo-editor.js';
import { InstitutionSearch, institutionLogoInfo, fetchInstitutionLogos, knownInstitutionId, inspectInstitutionLogo } from './institution-search.js';
import { putAvatar, getAvatar, removeAvatar } from './cloud-files.js';
import { readAutoSavePreference, writeAutoSavePreference } from './autosave-preference.js';
import { localMotion, writeLocalMotion } from './motion-storage.js';
import './profile.css';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const localSchoolLogoKey = uid => 'sl-school-logo:'+uid;
const sameSchool = (a,b) => String(a||'').trim().toLocaleLowerCase('pt-BR')===String(b||'').trim().toLocaleLowerCase('pt-BR');
const safe = message => Object.assign(Error(message), { userMessage: message });
export { readAutoSavePreference, writeAutoSavePreference, localMotion, writeLocalMotion };

export class ProfileSettings {
  constructor(account) { this.account = account; this.avatarUrl = ''; this.avatarKey = ''; this.draft = null; this.pending = null; this.photo = new PhotoEditor(this); this.institutions = new InstitutionSearch(account.root); account.root.addEventListener('error',e=>{if(e.target?.matches?.('.profile-school-logo'))e.target.hidden=true;},true); account.root.addEventListener('change',e=>{if(e.target.matches('[data-school-logo-upload]'))this.chooseSchoolLogo(e.target.files?.[0]);});account.root.addEventListener('click',e=>{if(e.target.closest('[data-school-logo-remove]')){this.schoolLogoVersion=(this.schoolLogoVersion||0)+1;this.schoolLogoPending=null;this.schoolLogoRemove=true;this.updateSchoolLogoEditor();}}); }
  reset() { this.photo.reset(); this.photoVersion = (this.photoVersion || 0) + 1; if (this.pending?.url) URL.revokeObjectURL(this.pending.url); if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl); this.avatarUrl = ''; this.avatarKey = ''; this.draft = null; this.pending = null; this.schoolLogoPending=null;this.schoolLogoRemove=false;this.schoolLogoVersion=(this.schoolLogoVersion||0)+1; }
  begin() { this.institutions.selected=null; this.photoVersion = (this.photoVersion || 0) + 1; if (this.pending?.url) URL.revokeObjectURL(this.pending.url); this.draft = { ...this.account.user?.user_metadata }; this.pending = null; this.removing = false; this.schoolLogoPending=null;this.schoolLogoRemove=false;this.schoolLogoVersion=(this.schoolLogoVersion||0)+1; }
  cancel() { this.photo.reset(); this.photoVersion = (this.photoVersion || 0) + 1; if (this.pending?.url && this.pending.url !== this.avatarUrl) URL.revokeObjectURL(this.pending.url); this.pending = null; this.removing = false; }
  applyPreferences() {
    const m = this.account.user?.user_metadata || {};
    const previous = document.documentElement.dataset.motion;
    const prevAutoSave = document.documentElement.dataset.autoSave;
    const theme=validTheme(m.theme);
    const autoSave = readAutoSavePreference(this.account.user);
    document.documentElement.dataset.uiStyle=validStyle(m.ui_style);
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.motion = this.account.user ? (m.reduced_motion ? 'reduced' : 'normal') : localMotion();
    document.documentElement.dataset.autoSave = autoSave ? 'on' : 'off';
    if (typeof m.auto_save === 'boolean') writeAutoSavePreference(m.auto_save);
    if (previous !== document.documentElement.dataset.motion) document.dispatchEvent(new Event('motion-preference-changed'));
    if (prevAutoSave !== document.documentElement.dataset.autoSave) document.dispatchEvent(new Event('autosave-preference-changed'));
  }
  avatar(big = false) {
    const m = this.account.user?.user_metadata || {}, initial = String(m.display_name || this.account.user?.email || 'P').slice(0, 1).toUpperCase();
    const url = this.removing ? '' : this.pending?.url || this.avatarUrl || (m.avatar_path?this.account.vault.list().find(s=>s.user.id===this.account.user?.id)?.avatar_thumbnail:'');
    return `<span class="profile-avatar ${big ? 'large' : ''}" aria-hidden="${!big}" data-initial="${esc(initial)}">${url ? `<img src="${esc(url)}" alt="${big ? 'Foto de perfil' : ''}">` : ''}</span>`;
  }
  localSchoolLogo(school) {
    try { const entry=JSON.parse(localStorage.getItem(localSchoolLogoKey(this.account.user?.id))||'null');
      return entry&&sameSchool(entry.school,school)&&/^data:image\/(?:png|webp);base64,/.test(entry.data||'')&&entry.data.length<350000?entry.data:'';
    } catch { return ''; }
  }
  schoolLogoEditor(school) {
    const logo=this.schoolLogoPending?.data||(!this.schoolLogoRemove&&this.localSchoolLogo(school))||'';
    return `<div class="school-logo-editor"><div class="school-logo-preview" data-school-logo-preview>${logo?`<img src="${esc(logo)}" alt="Marca escolhida">`:'<span>Sem marca própria</span>'}</div><div><label class="school-logo-upload">Escolher imagem<input type="file" data-school-logo-upload accept="image/png,image/jpeg,image/webp"></label><button type="button" data-school-logo-remove>Remover</button></div><small data-school-logo-status>Opcional · use uma imagem que você tenha permissão para usar. Salva apenas neste navegador.</small></div>`;
  }
  updateSchoolLogoEditor(message='') {
    const form=this.account.root.querySelector('#account-form'), preview=form?.querySelector('[data-school-logo-preview]'),status=form?.querySelector('[data-school-logo-status]');if(!preview)return;
    const school=form.querySelector('#profile-school')?.value||'',logo=this.schoolLogoPending?.data||(!this.schoolLogoRemove&&this.localSchoolLogo(school))||'';
    preview.replaceChildren();if(logo){const image=document.createElement('img');image.src=logo;image.alt='Marca escolhida';preview.append(image);}else preview.textContent='Sem marca própria';
    if(status)status.textContent=message||'Opcional · use uma imagem que você tenha permissão para usar. Salva apenas neste navegador.';
  }
  async chooseSchoolLogo(file) {
    const version=this.schoolLogoVersion=(this.schoolLogoVersion||0)+1;
    const form=this.account.root.querySelector('#account-form'),school=form?.querySelector('#profile-school')?.value.trim();
    if(!school){this.updateSchoolLogoEditor('Digite primeiro o nome da instituição.');return;}
    if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){this.updateSchoolLogoEditor('Escolha PNG, JPEG ou WebP de até 5 MB.');return;}
    const url=URL.createObjectURL(file);
    try { const image=new Image();image.src=url;await image.decode();if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error();
      const scale=Math.min(1,400/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      let data=canvas.toDataURL('image/png');if(data.length>300000)data=canvas.toDataURL('image/webp',.88);if(data.length>300000)throw Error();
      const inspected=await inspectInstitutionLogo(data);if(inspected?.url?.startsWith('data:image/'))data=inspected.url;
      if(version!==this.schoolLogoVersion||this.account.root.querySelector('#account-form')!==form)return;this.schoolLogoPending={school,data};this.schoolLogoRemove=false;this.updateSchoolLogoEditor('Imagem pronta. Clique em Salvar perfil.');
    } catch {this.updateSchoolLogoEditor('Não foi possível usar esta imagem. Tente outra.');} finally {URL.revokeObjectURL(url);}
  }
  card() {
    const m = this.account.user?.user_metadata || {}, custom=this.localSchoolLogo(m.school), logo=institutionLogoInfo(m.school,m.school_wikidata);
    return `<div class="profile-card">${this.avatar(true)}<h3>${esc(m.display_name || 'Seu espaço de professor')}</h3><p>${esc(this.account.user?.email)}</p>${m.school ? `<span class="profile-school">${custom?`<img class="profile-school-logo" src="${esc(custom)}" alt="Logo da instituição escolhida">`:logo?`<a href="${esc(logo.credit)}" target="_blank" rel="noopener noreferrer" aria-label="Créditos da marca da instituição"><img class="profile-school-logo" src="${esc(logo.url)}" alt="Logo da instituição" referrerpolicy="no-referrer"></a>`:'⌂'} ${esc(m.school)}</span>` : ''}${m.bio ? `<p class="profile-bio">${esc(m.bio)}</p>` : ''}</div><div class="profile-shortcuts"><button type="button" data-account-action="profile">✎ Editar perfil</button><button type="button" data-account-action="password">⌑ Alterar senha</button></div>`;
  }
  form() {
    if (this.photo.bitmap || this.photo.stream || this.photo.processing) return this.photo.markup();
    const m = this.draft || {};
    const autoSave = typeof m.auto_save === 'boolean' ? m.auto_save : readAutoSavePreference(this.account.user);
    return `<div class="profile-photo-edit">${this.avatar(true)}<div class="profile-photo-actions" role="group" aria-label="Foto de perfil"><label class="profile-photo-button" title="Escolher uma foto" aria-label="Escolher uma foto"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="4"/><circle cx="9" cy="10" r="1.8"/><path d="m4.5 17.5 4.2-4.2a2 2 0 0 1 2.8 0L20 21"/></svg><span>Escolher</span><input type="file" id="profile-photo" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"></label><button type="button" class="profile-photo-button" data-photo-action="camera" title="Tirar uma foto" aria-label="Tirar uma foto"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.6"/></svg><span>Tirar</span></button><button type="button" class="profile-photo-button danger" data-account-action="remove-photo" title="Remover a foto" aria-label="Remover a foto"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14M10 4h4l1 3H9l1-3Z"/><path d="m7 7 1 12.5h8L17 7"/><path d="M10.5 10.5v6M13.5 10.5v6"/></svg><span>Remover</span></button><input type="file" id="profile-camera-file" accept="image/*" capture="user" hidden></div></div>${this.photo.markup()}<label for="profile-name">Nome de exibição</label><input id="profile-name" name="display_name" autocomplete="nickname" maxlength="60" value="${esc(m.display_name)}" required><label for="profile-school">Escola ou instituição (opcional)</label><div class="institution-search"><input id="profile-school" name="school" maxlength="80" value="${esc(m.school)}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="institution-options" aria-describedby="institution-status"><div id="institution-options" class="institution-options" role="listbox" aria-label="Sugestões de instituição" hidden></div><small id="institution-status" role="status" aria-live="polite"></small></div>${this.schoolLogoEditor(m.school)}<label for="profile-bio">Sobre você (opcional)</label><textarea id="profile-bio" name="bio" maxlength="240" placeholder="O que você gosta de ensinar?">${esc(m.bio)}</textarea><input type="hidden" id="profile-theme" name="theme" value="${validTheme(m.theme)}"><div class="profile-swatches" role="group" aria-label="Cores do meu espaço">${themes.map(([id,name,color])=>{const gradient=/gradient/.test(color);return `<button type="button" class="profile-swatch ${gradient?'is-gradient':''}" data-profile-theme="${id}" style="--swatch:${color}" title="${esc(name)}" aria-label="Cor ${esc(name)}" aria-pressed="${validTheme(m.theme)===id}"></button>`;}).join('')}</div><label for="profile-style">Estilo do meu espaço</label><select id="profile-style" name="ui_style">${styles.map(([id,name])=>`<option value="${id}" ${validStyle(m.ui_style)===id?'selected':''}>${name}</option>`).join('')}</select><label class="profile-checkbox"><input type="checkbox" name="reduced_motion" ${m.reduced_motion ? 'checked' : ''}> Reduzir animações e efeitos</label><label class="profile-checkbox"><input type="checkbox" name="auto_save" ${autoSave ? 'checked' : ''}> Salvar aulas automaticamente (oculta botões de salvar)</label>`;
  }
  capture(form) { if (!form?.querySelector('[name=display_name]')) return this.draft; const values = new FormData(form); this.draft = { ...this.draft, display_name: values.get('display_name') || '', school: values.get('school') || '', bio: values.get('bio') || '', theme: validTheme(values.get('theme')), ui_style:validStyle(values.get('ui_style')), reduced_motion: values.has('reduced_motion'), auto_save: values.has('auto_save') }; return this.draft; }
  removePhoto() { this.photo.reset(); this.photoVersion = (this.photoVersion || 0) + 1; this.capture(this.account.root.querySelector('#account-form')); if (this.pending?.url) URL.revokeObjectURL(this.pending.url); this.pending = null; this.removing = true; this.account.paint(); }
  async save(values) {
    const uid = this.account.user?.id;
    const name = String(values.get('display_name') || '').trim().slice(0, 60);
    if (!name) throw safe('Escolha um nome para seu perfil.');
    const school=String(values.get('school')||'').trim().slice(0,80),chosen=this.institutions.selected,old=this.account.user.user_metadata||{};
    if(this.schoolLogoPending&&!sameSchool(school,this.schoolLogoPending.school))throw safe('O nome da instituição mudou. Escolha a imagem novamente para confirmar.');
    const previousAvatar = this.account.user.user_metadata?.avatar_path || null;
    let avatar = previousAvatar;
    if (this.pending) {
      try { avatar = await putAvatar(this.account.client, this.pending.file); }
      catch(error){throw safe(error.message?.includes('GIF')?error.message:'A foto não foi salva. Confira o armazenamento da conta e tente novamente.');}
    }
    if (this.removing) avatar = null;
    if (!uid || this.account.user?.id !== uid) throw safe('A conta mudou. Abra o perfil novamente.');
    const autoSave = values.has('auto_save');
    const schoolId=chosen?.name===school?chosen.wikidata:school===old.school?old.school_wikidata||knownInstitutionId(school):knownInstitutionId(school);
    const result = await this.account.client.auth.updateUser({ data: { display_name: name, school, school_wikidata:/^Q[1-9][0-9]{0,11}$/.test(schoolId||'')?schoolId:'', bio: String(values.get('bio') || '').trim().slice(0, 240), theme:validTheme(values.get('theme')),ui_style:validStyle(values.get('ui_style')), reduced_motion: values.has('reduced_motion'), auto_save: autoSave, avatar_path: avatar } });
    if (this.account.user?.id !== uid) throw safe('A conta mudou. Abra o perfil novamente.');
    if (!result.error) {
      try{const key=localSchoolLogoKey(uid);if(this.schoolLogoPending)localStorage.setItem(key,JSON.stringify(this.schoolLogoPending));else if(this.schoolLogoRemove)localStorage.removeItem(key);}catch{result.warning='Perfil salvo, mas não foi possível guardar a marca neste navegador.';}
      this.schoolLogoPending=null;this.schoolLogoRemove=false;
      writeAutoSavePreference(autoSave);
      if (previousAvatar && avatar && previousAvatar !== avatar) await removeAvatar(this.account.client, previousAvatar).catch(() => {});
      if (this.removing) await removeAvatar(this.account.client, previousAvatar).catch(() => {});
      if (this.pending?.url) { if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl); this.avatarUrl = this.pending.url; }
      else if (this.removing && this.avatarUrl) { URL.revokeObjectURL(this.avatarUrl); this.avatarUrl = ''; }
      this.pending = null; this.removing = false; this.avatarKey = '';
    }
    return result;
  }
  async changePassword(values) {
    if (values.get('password') !== values.get('password_confirm')) throw safe('As duas novas senhas precisam ser iguais.');
    const signed = await this.account.client.auth.signInWithPassword({ email: this.account.user.email, password: values.get('current_password') });
    if (signed.error) throw signed.error;
    return this.account.client.auth.updateUser({ password: values.get('password') });
  }
  async refreshSchoolLogo(){
    const user=this.account.user,school=user?.user_metadata?.school,id=user?.user_metadata?.school_wikidata||knownInstitutionId(school);if(!id||institutionLogoInfo(school,id))return;
    try{await fetchInstitutionLogos([id]);if(this.account.user?.id===user.id&&this.account.user?.user_metadata?.school===school&&this.account.mode==='account')this.account.paint();}catch{/* pesquisa e perfil continuam disponíveis sem logo */}
  }
  async refreshAvatar() {
    const user = this.account.user, path = user?.user_metadata?.avatar_path;
    if (!path || this.pending) return;
    const key = `${user.id}:${path}:${user.updated_at}`;
    if (this.avatarKey === key) return; this.avatarKey = key;
    try {
      const blob = await getAvatar(this.account.client, path);
      if (this.account.user?.id !== user.id || this.avatarKey !== key) return;
      if (!blob.size || !blob.type.startsWith('image/')) throw Error('Foto indisponível.');
      if (this.avatarUrl) URL.revokeObjectURL(this.avatarUrl); this.avatarUrl = URL.createObjectURL(blob);
      try{const bitmap=await createImageBitmap(blob),canvas=document.createElement('canvas');canvas.width=canvas.height=64;const side=Math.min(bitmap.width,bitmap.height);canvas.getContext('2d').drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,64,64);bitmap.close();this.account.vault.thumbnail(user.id,canvas.toDataURL('image/webp',.7));}catch{}
      this.account.updateProfile(this.account.root);
      if (this.account.mode === 'account') this.account.paint();
    } catch { if (this.avatarKey === key) this.avatarKey = ''; /* Allow retry instead of caching a failed request. */ }
  }
}
