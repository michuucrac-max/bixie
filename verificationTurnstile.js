const VERIFY_URL="https://challenges.cloudflare.com/turnstile/v0/siteverify";

export class TurnstileVerificationError extends Error {
  constructor(message,status=400,codes=[]){
    super(message);
    this.name="TurnstileVerificationError";
    this.status=status;
    this.codes=Array.isArray(codes)?codes:[];
  }
}

/**
 * Validates a Turnstile token from the server only.
 * The caller must bind expectedHostname, expectedAction and expectedCdata
 * to the current authenticated user/session and server-side challenge.
 */
export async function verifyTurnstileToken({
  token,
  secret,
  expectedHostname,
  expectedAction="bixie_verification",
  expectedCdata,
  remoteIp="",
  fetchImpl=globalThis.fetch,
  timeoutMs=8000
}={}){
  if(typeof secret!=="string"||secret.trim().length<10){
    throw new TurnstileVerificationError("Turnstile is not configured on this server.",503);
  }
  if(typeof token!=="string"||token.length<20||token.length>2048){
    throw new TurnstileVerificationError("The verification token is not valid.",400);
  }
  if(typeof fetchImpl!=="function"){
    throw new TurnstileVerificationError("The external verification service is unavailable.",503);
  }
  const body=new URLSearchParams({secret:secret.trim(),response:token});
  if(remoteIp)body.set("remoteip",String(remoteIp).slice(0,64));
  let response;
  try{
    response=await fetchImpl(VERIFY_URL,{
      method:"POST",
      headers:{"content-type":"application/x-www-form-urlencoded"},
      body,
      signal:typeof AbortSignal!=="undefined"&&AbortSignal.timeout?AbortSignal.timeout(timeoutMs):undefined
    });
  }catch{
    throw new TurnstileVerificationError("Could not contact the verification service. Please try again.",502);
  }
  if(!response?.ok){
    throw new TurnstileVerificationError("The verification service returned an unexpected response.",502);
  }
  let result;
  try{result=await response.json();}
  catch{throw new TurnstileVerificationError("The verification service returned an invalid response.",502);}
  if(result?.success!==true){
    throw new TurnstileVerificationError("The security check was not accepted. Complete a new challenge.",400,result?.["error-codes"]||[]);
  }
  if(expectedHostname&&String(result.hostname||"").toLowerCase()!==String(expectedHostname).toLowerCase()){
    throw new TurnstileVerificationError("The check was completed from an unauthorised domain.",400);
  }
  if(expectedAction&&result.action!==expectedAction){
    throw new TurnstileVerificationError("The check action does not match.",400);
  }
  if(expectedCdata&&result.cdata!==expectedCdata){
    throw new TurnstileVerificationError("The check does not belong to this challenge.",400);
  }
  return {
    hostname:String(result.hostname||""),
    action:String(result.action||""),
    challengeTs:String(result.challenge_ts||""),
    cdata:String(result.cdata||"")
  };
}
