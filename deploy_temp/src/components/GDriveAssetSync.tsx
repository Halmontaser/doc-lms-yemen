import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { RefreshCw, CheckCircle, AlertCircle, Lock, Upload as UploadIcon, HardDrive } from 'lucide-react';
import { cn } from '../lib/utils';
import { R2Client } from '../lib/r2';

export const GDriveAssetSync: React.FC = () => {
  const { memberships, activeTenant } = useAuth();
  const isAdmin = memberships.find(m => m.tenant_id === activeTenant?.id)?.role === 'super_admin';
  
  // R2 Upload State
  const [r2File, setR2File] = useState<File | null>(null);
  const [r2Status, setR2Status] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [r2Error, setR2Error] = useState<string | null>(null);
  const [r2UploadedUrl, setR2UploadedUrl] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="p-8 bg-white rounded-3xl border border-slate-200 text-center">
        <Lock className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-900">Access Restricted</h2>
        <p className="text-slate-500 mt-2">Only system administrators can access this tool.</p>
      </div>
    );
  }

  const handleR2Upload = async () => {
    if (!r2File) return;

    setR2Status('uploading');
    setR2Error(null);
    setR2UploadedUrl(null);

    const result = await R2Client.uploadFile(r2File);

    if (result.success && result.key) {
      setR2Status('success');
      // If there's a public URL, otherwise fallback to generating a download URL for testing
      if (result.publicUrl) {
         setR2UploadedUrl(result.publicUrl);
      } else {
         const presignedUrl = await R2Client.getDownloadUrl(result.key);
         setR2UploadedUrl(presignedUrl || `R2 Key: ${result.key}`);
      }
    } else {
      setR2Status('error');
      setR2Error(result.error || 'Unknown upload error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Cloudflare R2 Testing Widget */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden mb-8">
        <div className="bg-orange-500 p-8 text-white relative overflow-hidden">
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <HardDrive className="w-8 h-8" />
                <h1 className="text-2xl font-black">Cloudflare R2 Direct Upload</h1>
              </div>
              <p className="text-orange-100 font-medium max-w-md">
                Upload static courses (e.g. .zip) or any other resource directly to your R2 bucket.
              </p>
            </div>
            <UploadIcon className="w-24 h-24 absolute right-10 opacity-20 -bottom-6" />
          </div>
        </div>
        <div className="p-8 space-y-6">
          <div className="flex flex-col md:flex-row items-center gap-4">
             <input 
                type="file" 
                onChange={(e) => {
                  if(e.target.files && e.target.files[0]) {
                    setR2File(e.target.files[0]);
                    setR2Status('idle');
                  }
                }}
                className="w-full p-2 border border-slate-200 rounded-xl bg-slate-50"
             />
             <button
               disabled={!r2File || r2Status === 'uploading'}
               onClick={handleR2Upload}
               className={cn(
                 "flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold w-full md:w-auto transition-all text-white",
                 (r2Status === 'uploading' || !r2File) ? "bg-slate-300 cursor-not-allowed" : "bg-orange-500 hover:bg-orange-600 shadow-lg shadow-orange-100"
               )}
             >
               {r2Status === 'uploading' ? (
                 <><RefreshCw className="w-5 h-5 animate-spin" /> Uploading...</>
               ) : (
                 <><UploadIcon className="w-5 h-5" /> Upload to R2</>
               )}
             </button>
          </div>
          
          {r2Status === 'error' && (
             <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex gap-3 text-red-600">
                <AlertCircle className="w-5 h-5" />
                <span>{r2Error}</span>
             </div>
          )}

          {r2Status === 'success' && (
             <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl space-y-2">
                <div className="flex gap-3 text-emerald-800 font-bold">
                  <CheckCircle className="w-5 h-5" />
                  <span>Upload Successful!</span>
                </div>
                {r2UploadedUrl && (
                  <div className="pl-8 text-sm break-all">
                    <span className="font-semibold text-emerald-700">URL: </span>
                    <a href={r2UploadedUrl} target="_blank" rel="noreferrer" className="text-emerald-600 hover:underline">
                      {r2UploadedUrl}
                    </a>
                  </div>
                )}
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

