'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MailCheck, ShieldCheck } from 'lucide-react';
import { post } from '@/lib/api';
export default function Page() {
 const [email,setEmail]=useState(''),[challenge,setChallenge]=useState(''),[otp,setOtp]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[done,setDone]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{if(!challenge){const r=await post<{challengeId:string;message:string}>('/auth/password/forgot',{email});setChallenge(r.challengeId);setMessage(r.message);}else{if(password!==confirm)throw new Error('Hai mật khẩu chưa khớp.');await post('/auth/password/reset',{challengeId:challenge,otp,password});setDone(true);setPassword('');setConfirm('');setOtp('');setMessage('Mật khẩu đã được đặt lại. Hãy đăng nhập bằng mật khẩu mới.');}}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <div className="auth-scene"><section className="auth-shell security-recovery"><div className="auth-panel">
  {challenge?<MailCheck size={32}/>:<ShieldCheck size={32}/>}<h1>Khôi phục mật khẩu</h1>
  {!done&&<form onSubmit={submit}><label className="field">Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={254} disabled={!!challenge}/></label>
  {challenge&&<><label className="field">Mã xác thực<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} required/></label><label className="field">Mật khẩu mới<input type="password" autoComplete="new-password" minLength={10} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} required/></label><label className="field">Nhập lại mật khẩu<input type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label></>}
  <button className="button full-width" disabled={busy}>{busy?'Đang xử lý…':challenge?'Đặt lại mật khẩu':'Gửi mã khôi phục'}</button>
  {challenge&&<button type="button" className="text-link" onClick={()=>{setChallenge('');setOtp('');setMessage('');}}>Yêu cầu mã mới hoặc đổi email</button>}</form>}
  {message&&<p role="status">{message}</p>}{error&&<p className="error-message" role="alert">{error}</p>}<Link href="/dang-nhap">Quay lại đăng nhập</Link>
 </div></section></div>;
}
