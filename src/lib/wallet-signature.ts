import "server-only";
import { address, getBase64Encoder, getPublicKeyFromAddress, isAddress, verifySignature, type SignatureBytes } from "@solana/kit";

// Checks that a base64 ed25519 signature over the UTF-8 message was made by the wallet's key.
export async function verifyWalletSignature(wallet: string, message: string, signatureBase64: string): Promise<boolean> {
  if (!isAddress(wallet)) return false;
  try {
    const key = await getPublicKeyFromAddress(address(wallet));
    const signature = getBase64Encoder().encode(signatureBase64) as SignatureBytes;
    return signature.length === 64 && (await verifySignature(key, signature, new TextEncoder().encode(message)));
  } catch {
    return false;
  }
}
