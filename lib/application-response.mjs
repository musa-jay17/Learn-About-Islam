export async function readApplicationResponse(response) {
  if (response.status === 413) throw new Error('The upload is too large. Each file must be 5 MB or smaller, with no more than 10 supporting documents.');
  const type=response.headers.get('content-type')||'';
  if(!type.includes('application/json')) throw new Error('The server could not accept the application. Your entered details have been kept. Please try again.');
  let result;try{result=await response.json()}catch{throw new Error('The server could not accept the application. Your entered details have been kept. Please try again.');}
  if(!response.ok||!result?.reference)throw new Error(result?.error||'Submission failed.');
  return result;
}
