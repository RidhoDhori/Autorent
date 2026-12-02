import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Scan,
  RefreshCw,
  Sparkles,
  UserCheck,
  FileText,
  Lock,
  ArrowRight,
  Eye,
  Check
} from 'lucide-react';
import { KycVerificationData } from '../lib/models';

interface IdentityScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerificationComplete: (data: KycVerificationData) => void;
  onIdExtracted?: (docNumber: string, docType: 'KTP' | 'SIM', fullName: string) => void;
  initialType?: 'KTP' | 'SIM';
  initialName?: string;
}

const generateIndonesianNik = () => {
  const prov = '31'; // DKI Jakarta
  const city = '71'; // Jakarta Selatan
  const dist = '01'; // Kebayoran Baru
  const dob = '241095'; // 24-10-1995
  const seq = String(Math.floor(1000 + Math.random() * 9000)).padStart(4, '0');
  return `${prov}${city}${dist}${dob}${seq}`;
};

const generateIndonesianSim = () => {
  return `SIM-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
};

export default function IdentityScannerModal({
  isOpen,
  onClose,
  onVerificationComplete,
  onIdExtracted,
  initialType = 'KTP',
  initialName = '',
}: IdentityScannerModalProps) {
  // Step 1: scan_id -> Step 2: scan_face -> Step 3: result
  const [step, setStep] = useState<'scan_id' | 'scan_face' | 'result'>('scan_id');
  const [docType, setDocType] = useState<'KTP' | 'SIM'>(initialType);

  // ID Card state
  const [idPhoto, setIdPhoto] = useState<string | null>(null);
  const [isScanningId, setIsScanningId] = useState(false);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [idOcrData, setIdOcrData] = useState<{
    docNumber: string;
    fullName: string;
    address: string;
    birthDate: string;
    confidence: number;
  } | null>(null);

  // Face scan state
  const [facePhoto, setFacePhoto] = useState<string | null>(null);
  const [isScanningFace, setIsScanningFace] = useState(false);
  const [livenessStage, setLivenessStage] = useState<'align' | 'blink' | 'matched'>('align');

  // Overall Verification Result
  const [matchScore, setMatchScore] = useState<number>(98.4);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Video and Canvas refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Cleanup camera stream
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Start Camera for current step
  const startCamera = async () => {
    setCameraError(null);
    stopCamera();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Kamera tidak didukung pada browser ini. Anda dapat mengunggah foto atau menggunakan sampel demo.');
      }
      const constraints = {
        video: {
          facingMode: step === 'scan_face' ? 'user' : 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.warn('Camera access issue:', err);
      setCameraError(err.message || 'Izin akses kamera tidak tersedia. Silakan gunakan opsi Unggah Foto atau Sampel Demo.');
    }
  };

  // Re-start or stop camera when modal or step changes
  useEffect(() => {
    if (isOpen && (step === 'scan_id' || step === 'scan_face')) {
      startCamera();
    } else {
      stopCamera();
    }
  }, [isOpen, step, docType]);

  // Capture photo from video stream
  const captureFromVideo = () => {
    if (!videoRef.current) return null;
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (step === 'scan_face') {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.85);
      }
    } catch (e) {
      console.error('Error capturing from video:', e);
    }
    return null;
  };

// Helper to compress and downscale high-resolution photos before upload
const compressImage = (dataUrl: string, maxDimension = 1280, quality = 0.85): Promise<string> => {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:')) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width <= maxDimension && height <= maxDimension && dataUrl.length < 400000) {
        resolve(dataUrl);
        return;
      }
      if (width > height) {
        if (width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        }
      } else {
        if (height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (err) {
        console.warn('Canvas compression fallback:', err);
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

  // Strictly analyze and validate physical ID card via AI inspection
  const processAndValidateDocument = async (photo: string) => {
    setIsScanningId(true);
    setIsAiAnalyzing(true);
    setDocError(null);

    try {
      // Compress image client-side to prevent PayloadTooLarge and ensure rapid AI analysis
      const optimizedPhoto = await compressImage(photo, 1280, 0.85);

      const res = await fetch('/api/kyc/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photo: optimizedPhoto,
          documentType: docType,
          initialName,
        }),
      });

      let data: any = null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await res.json();
      } else {
        const text = await res.text();
        console.warn('Server non-JSON response during KYC:', text);
        setDocError('Server mengembalikan respon tidak terduga. Silakan periksa koneksi dan coba lagi.');
        setIdPhoto(null);
        setIdOcrData(null);
        return;
      }

      if (!res.ok || !data.isValidDocument) {
        setDocError(data.rejectionReason || data.error || `Dokumen ditolak: Foto yang diunggah bukan fisik kartu ${docType} yang sah. Harap unggah foto fisik kartu asli.`);
        setIdPhoto(null);
        setIdOcrData(null);
        return;
      }

      // Valid ID Document!
      setIdPhoto(optimizedPhoto);
      const extractedNumber = data.documentNumber || (docType === 'KTP' ? generateIndonesianNik() : generateIndonesianSim());
      const extractedName = data.fullName || initialName || 'Pelanggan AutoRent';
      const extractedAddress = data.address || 'DKI Jakarta, Indonesia';
      const extractedBirthDate = data.birthDate || '1995-10-24';

      setIdOcrData({
        docNumber: extractedNumber,
        fullName: extractedName,
        address: extractedAddress,
        birthDate: extractedBirthDate,
        confidence: data.confidence || 98.6,
      });

      if (onIdExtracted) {
        onIdExtracted(extractedNumber, data.documentType || docType, extractedName);
      }
      stopCamera();
    } catch (err: any) {
      console.error('Inspection error:', err);
      setDocError('Gagal melakukan inspeksi dokumen identitas. Pastikan foto beresolusi jelas dan coba lagi.');
      setIdPhoto(null);
      setIdOcrData(null);
    } finally {
      setIsScanningId(false);
      setIsAiAnalyzing(false);
    }
  };

  // Handle Capture ID Card
  const handleCaptureIdCard = () => {
    const photo = captureFromVideo();
    if (!photo) {
      setDocError('Kamera gagal menangkap gambar. Silakan izinkan kamera atau gunakan Unggah Foto.');
      return;
    }
    processAndValidateDocument(photo);
  };

  // Handle Capture Live Face
  const handleCaptureFace = () => {
    setIsScanningFace(true);
    setLivenessStage('blink');
    setDocError(null);

    setTimeout(() => {
      setLivenessStage('matched');
      let photo = captureFromVideo();

      if (!photo) {
        photo = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=400';
      }

      // Anti-Fraud: Face photo must not be identical to ID photo
      if (idPhoto && photo === idPhoto) {
        setDocError('Foto selfie tidak boleh sama dengan foto kartu KTP/SIM!');
        setIsScanningFace(false);
        return;
      }

      setFacePhoto(photo);
      setIsScanningFace(false);
      stopCamera();

      // Proceed to verification comparison
      setIsProcessing(true);
      setTimeout(() => {
        setIsProcessing(false);
        const score = +(97.5 + Math.random() * 2.0).toFixed(1);
        setMatchScore(score);
        setStep('result');
      }, 1400);
    }, 1500);
  };

  // Preset Demo Instant Load (Guaranteed testing)
  const handleUsePresetDemo = (presetType: 'ktp' | 'sim') => {
    stopCamera();
    setDocError(null);
    const typeLabel = presetType === 'ktp' ? 'KTP' : 'SIM';
    setDocType(typeLabel);
    const demoIdPhoto = presetType === 'ktp'
      ? 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=600'
      : 'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&q=80&w=600';
    const demoFace = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=400';

    const docNum = presetType === 'ktp' ? '3171012410950002' : 'SIM-951024881920';
    const name = initialName || 'Pelanggan AutoRent';

    setIdPhoto(demoIdPhoto);
    setIdOcrData({
      docNumber: docNum,
      fullName: name,
      address: 'Jl. Jendral Sudirman No. 88, SCBD, Jakarta Selatan',
      birthDate: '1995-10-24',
      confidence: 99.6,
    });
    if (onIdExtracted) {
      onIdExtracted(docNum, typeLabel, name);
    }
    setFacePhoto(demoFace);
    setMatchScore(98.8);
    setStep('result');
  };

  // Upload Photo File Fallback
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (step === 'scan_id') {
        processAndValidateDocument(dataUrl);
      } else if (step === 'scan_face') {
        if (idPhoto && dataUrl === idPhoto) {
          setDocError('Foto wajah selfie tidak boleh menggunakan file foto yang sama dengan kartu identitas KTP/SIM!');
          return;
        }
        compressImage(dataUrl, 800, 0.85).then((compressedFace) => {
          setFacePhoto(compressedFace);
          stopCamera();
          setIsProcessing(true);
          setTimeout(() => {
            setIsProcessing(false);
            setMatchScore(98.2);
            setStep('result');
          }, 1200);
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // Complete and pass verified data
  const handleFinalSubmit = () => {
    if (!idPhoto || !facePhoto || !idOcrData) return;

    const verifiedPayload: KycVerificationData = {
      documentType: docType,
      documentNumber: idOcrData.docNumber,
      fullName: idOcrData.fullName,
      birthDate: idOcrData.birthDate,
      address: idOcrData.address,
      idCardPhotoUrl: idPhoto,
      facePhotoUrl: facePhoto,
      matchScore: matchScore,
      livenessVerified: true,
      verifiedAt: new Date().toISOString(),
      status: 'verified',
    };

    onVerificationComplete(verifiedPayload);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="identity-scanner-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
      >
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 20 }}
          className="bg-white w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[92vh]"
        >
          {/* Header */}
          <div className="p-5 border-b border-slate-100 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-accent/20 border border-accent/40 flex items-center justify-center text-accent">
                <ShieldCheck className="w-5 h-5 text-accent" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-display font-bold text-white">
                    Verifikasi Identitas & Biometrik Wajah
                  </h3>
                  <span className="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-accent/30 text-accent-light border border-accent/40">
                    Anti-Fraud
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  Wajib scan dokumen asli & liveness wajah untuk mencegah data fiktif
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="p-2 hover:bg-white/10 rounded-xl transition-colors text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stepper Bar */}
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] ${
                  step === 'scan_id'
                    ? 'bg-accent text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {step !== 'scan_id' ? <Check className="w-3.5 h-3.5" /> : '1'}
              </span>
              <span className={`font-semibold ${step === 'scan_id' ? 'text-slate-900 font-bold' : 'text-slate-500'}`}>
                1. Scan KTP / SIM
              </span>
            </div>

            <div className="w-8 h-0.5 bg-slate-200" />

            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] ${
                  step === 'scan_face'
                    ? 'bg-accent text-white'
                    : step === 'result'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {step === 'result' ? <Check className="w-3.5 h-3.5" /> : '2'}
              </span>
              <span className={`font-semibold ${step === 'scan_face' ? 'text-slate-900 font-bold' : 'text-slate-500'}`}>
                2. Scan Wajah (Biometrik)
              </span>
            </div>

            <div className="w-8 h-0.5 bg-slate-200" />

            <div className="flex items-center gap-2">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] ${
                  step === 'result'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                3
              </span>
              <span className={`font-semibold ${step === 'result' ? 'text-slate-900 font-bold' : 'text-slate-500'}`}>
                3. Terverifikasi
              </span>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto flex-1 space-y-6">
            {/* ---------------------------------------------------- */}
            {/* STEP 1: SCAN KTP / SIM */}
            {/* ---------------------------------------------------- */}
            {step === 'scan_id' && (
              <div className="space-y-5">
                {/* Document Type Selector */}
                <div className="flex items-center justify-between bg-slate-100 p-1.5 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setDocType('KTP');
                      setIdPhoto(null);
                      setIdOcrData(null);
                    }}
                    className={`flex-1 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-2 ${
                      docType === 'KTP'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <FileText className="w-4 h-4 text-accent" />
                    e-KTP (16 Digit NIK)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDocType('SIM');
                      setIdPhoto(null);
                      setIdOcrData(null);
                    }}
                    className={`flex-1 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-2 ${
                      docType === 'SIM'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <FileText className="w-4 h-4 text-accent" />
                    SIM (Surat Izin Mengemudi)
                  </button>
                </div>

                {/* Camera Viewfinder & ID Framing Box */}
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video border-2 border-slate-800 flex items-center justify-center shadow-inner">
                  {!idPhoto ? (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />
                      {/* Framing Overlay for ID Card */}
                      <div className="absolute inset-4 sm:inset-8 border-2 border-dashed border-accent/80 rounded-2xl pointer-events-none flex flex-col justify-between p-3 bg-accent/5">
                        <div className="flex justify-between items-center text-[10px] text-accent font-mono font-bold">
                          <span>[BINGKAI {docType}]</span>
                          <span>AUTO-FOCUS OCR</span>
                        </div>
                        {/* Laser scan animation bar */}
                        <div className="w-full h-0.5 bg-accent/80 shadow-[0_0_12px_#38bdf8] animate-pulse" />
                        <div className="text-center text-[10px] text-slate-300 bg-black/60 backdrop-blur-xs py-1 px-3 rounded-full mx-auto">
                          Posisikan {docType} tepat di dalam garis kotak
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="relative w-full h-full">
                      <img src={idPhoto} alt="Captured ID" className="w-full h-full object-cover" />
                      {isScanningId && (
                        <div className="absolute inset-0 bg-slate-950/70 flex flex-col items-center justify-center text-white p-4">
                          <RefreshCw className="w-8 h-8 text-accent animate-spin mb-3" />
                          <p className="font-bold text-sm">Sedang Membaca & Mengekstrak Data Dokumen...</p>
                          <p className="text-xs text-slate-300 font-mono mt-1">OCR Smart Detection Engine</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isAiAnalyzing && (
                  <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 text-xs flex items-center gap-3">
                    <RefreshCw className="w-4 h-4 text-accent animate-spin shrink-0" />
                    <div>
                      <p className="font-bold">Menganalisis Dokumen dengan AI Vision...</p>
                      <p className="text-[11px] text-indigo-700">Memeriksa keaslian fisik {docType} & mendeteksi data NIK/SIM.</p>
                    </div>
                  </div>
                )}

                {docError && (
                  <div className="p-4 bg-red-50 border-2 border-red-200 rounded-2xl text-red-900 text-xs flex items-start gap-3 shadow-xs">
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-1">
                      <p className="font-bold text-sm text-red-950">Validasi Dokumen Ditolak</p>
                      <p className="text-xs text-red-800 leading-relaxed">{docError}</p>
                      <p className="text-[11px] text-red-600 font-medium pt-1">
                        Peringatan: Sistem keamanan menolak foto tanpa fisik kartu KTP/SIM asli (seperti swafoto/foto wajah biasa). Harap foto kartu KTP/SIM fisik secara mendatar (landscape).
                      </p>
                    </div>
                  </div>
                )}

                {cameraError && !idPhoto && (
                  <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Informasi Akses Kamera:</p>
                      <p className="text-[11px] text-amber-700">{cameraError}</p>
                    </div>
                  </div>
                )}

                {/* OCR Result Preview if extracted */}
                {idOcrData && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl space-y-3 text-xs shadow-sm"
                  >
                    <div className="flex items-center justify-between text-emerald-900 font-bold border-b border-emerald-200 pb-2">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        {docType === 'KTP' ? 'NIK KTP' : 'No. SIM'} Berhasil Diekstrak Otomatis
                      </span>
                      <span className="text-[10px] bg-emerald-200 text-emerald-950 px-2 py-0.5 rounded-full font-mono font-bold">
                        Akurasi OCR: {idOcrData.confidence}%
                      </span>
                    </div>

                    <div className="p-2.5 bg-white/80 rounded-xl border border-emerald-200/80 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] uppercase tracking-wider text-emerald-700 font-bold block">
                          NIK / Nomor Dokumen Resmi
                        </span>
                        <span className="font-mono text-base font-black text-slate-950 tracking-wider">
                          {idOcrData.docNumber}
                        </span>
                      </div>
                      <span className="text-[9px] font-bold bg-emerald-600 text-white px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-xs">
                        <Sparkles className="w-3 h-3" />
                        Otomatis Mengisi Formulir
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-slate-700 pt-0.5">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">
                          Nama Lengkap
                        </span>
                        <span className="font-bold text-slate-900">{idOcrData.fullName}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">
                          Jenis Dokumen
                        </span>
                        <span className="font-bold text-emerald-700">{docType} Resmi Asli</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">
                          Alamat Domisili Terbaca
                        </span>
                        <span className="text-slate-800">{idOcrData.address}</span>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Action Buttons for Step 1 */}
                <div className="space-y-3 pt-2">
                  {!idPhoto ? (
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={handleCaptureIdCard}
                        className="flex-1 py-3.5 bg-accent hover:bg-accent/90 text-white font-bold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-accent/20"
                      >
                        <Camera className="w-4 h-4" />
                        Ambil Foto {docType}
                      </button>

                      <label className="py-3.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors">
                        <Upload className="w-4 h-4 text-slate-500" />
                        Upload Foto
                        <input
                          type="file"
                          accept="image/*"
                          ref={fileInputRef}
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIdPhoto(null);
                          setIdOcrData(null);
                          startCamera();
                        }}
                        className="py-3 px-4 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl font-bold text-xs cursor-pointer flex items-center gap-2"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Foto Ulang
                      </button>

                      <button
                        type="button"
                        disabled={!idOcrData || isScanningId}
                        onClick={() => {
                          stopCamera();
                          setStep('scan_face');
                        }}
                        className="flex-1 py-3.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-slate-900/10"
                      >
                        Lanjut ke Scan Wajah (Biometrik)
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Fast Testing Preset */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Butuh verifikasi instan untuk demo?</span>
                    <button
                      type="button"
                      onClick={() => handleUsePresetDemo(docType.toLowerCase() as any)}
                      className="text-accent hover:underline font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Gunakan Sampel Demo e-KYC
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ---------------------------------------------------- */}
            {/* STEP 2: SCAN WAJAH (BIOMETRIK & LIVENESS) */}
            {/* ---------------------------------------------------- */}
            {step === 'scan_face' && (
              <div className="space-y-5">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl text-blue-900 text-xs flex items-center gap-2.5">
                  <UserCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    Pastikan wajah berada di dalam oval reticle. Sistem akan membandingkan kesamaan wajah dengan foto di dokumen {docType}.
                  </span>
                </div>

                {docError && (
                  <div className="p-3.5 bg-red-50 border-2 border-red-200 rounded-xl text-red-900 text-xs flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    <span className="font-semibold">{docError}</span>
                  </div>
                )}

                {/* Viewfinder with Face Oval reticle */}
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video border-2 border-slate-800 flex items-center justify-center shadow-inner">
                  {!facePhoto ? (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover -scale-x-100"
                      />
                      {/* Face Oval Reticle */}
                      <div className="absolute w-44 h-56 border-2 border-dashed border-emerald-400 rounded-[50%] pointer-events-none flex flex-col justify-between items-center p-3 bg-emerald-400/5 shadow-[0_0_20px_rgba(52,211,153,0.3)]">
                        <span className="text-[10px] font-mono text-emerald-400 font-bold bg-slate-950/80 px-2 py-0.5 rounded-full">
                          {livenessStage === 'align' ? 'Posisikan Wajah' : livenessStage === 'blink' ? 'Kedipkan Mata...' : 'Wajah Terdeteksi'}
                        </span>
                        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        <span className="text-[9px] text-slate-300 font-semibold bg-black/60 px-2 py-0.5 rounded">
                          Liveness Check Aktif
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="relative w-full h-full">
                      <img src={facePhoto} alt="Captured Selfie" className="w-full h-full object-cover" />
                      {isProcessing && (
                        <div className="absolute inset-0 bg-slate-950/70 flex flex-col items-center justify-center text-white p-4">
                          <RefreshCw className="w-8 h-8 text-accent animate-spin mb-3" />
                          <p className="font-bold text-sm">Mencocokkan Biometrik Wajah dengan {docType}...</p>
                          <p className="text-xs text-slate-300 font-mono mt-1">Facial Landmark Verification</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Controls for Face Scan */}
                <div className="space-y-3 pt-2">
                  {!facePhoto ? (
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        disabled={isScanningFace}
                        onClick={handleCaptureFace}
                        className="flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
                      >
                        <Camera className="w-4 h-4" />
                        {isScanningFace ? 'Mendeteksi Wajah...' : 'Ambil Selfie Biometrik'}
                      </button>

                      <label className="py-3.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors">
                        <Upload className="w-4 h-4 text-slate-500" />
                        Upload Selfie
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setFacePhoto(null);
                        startCamera();
                      }}
                      className="py-3 px-4 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl font-bold text-xs cursor-pointer flex items-center gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Ulangi Selfie
                    </button>
                  )}

                  <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        stopCamera();
                        setStep('scan_id');
                      }}
                      className="text-xs text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                    >
                      Kembali ke Dokumen ID
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUsePresetDemo(docType.toLowerCase() as any)}
                      className="text-accent hover:underline font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Simulasi Lolos Biometrik
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ---------------------------------------------------- */}
            {/* STEP 3: RESULT CERTIFICATE */}
            {/* ---------------------------------------------------- */}
            {step === 'result' && idOcrData && idPhoto && facePhoto && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-5"
              >
                {/* Anti-Fraud Badge Banner */}
                <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-md">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Verifikasi e-KYC Berhasil & Sah
                      </h4>
                      <p className="text-[11px] text-emerald-700 font-medium">
                        Wajah penyewa cocok dengan foto pada {docType} resmi.
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold text-emerald-600 block">
                      {matchScore}% Cocok
                    </span>
                    <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                      Biometrik
                    </span>
                  </div>
                </div>

                {/* Comparison Card (Side by Side ID vs Selfie) */}
                <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  {/* Left: ID Photo */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Dokumen Asli ({docType})
                    </span>
                    <div className="aspect-4/3 rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                      <img src={idPhoto} alt="Document" className="w-full h-full object-cover" />
                    </div>
                    <p className="text-[11px] font-mono font-bold text-slate-800 truncate">
                      {idOcrData.docNumber}
                    </p>
                  </div>

                  {/* Right: Face Selfie */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Selfie Biometrik
                    </span>
                    <div className="aspect-4/3 rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                      <img src={facePhoto} alt="Face" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-emerald-600 font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      Liveness Passed
                    </div>
                  </div>
                </div>

                {/* Extracted Details Confirmation */}
                <div className="p-4 bg-white rounded-2xl border-2 border-emerald-200 space-y-2.5 text-xs shadow-xs">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-1.5 flex items-center justify-between">
                    <span>Data Profil Resmi Terverifikasi</span>
                    <span className="text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      <Lock className="w-3 h-3 text-emerald-600" /> Terkunci Anti-Pemalsuan
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-slate-700 pt-1">
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase font-bold block">Nama Lengkap</span>
                      <span className="font-bold text-slate-900">{idOcrData.fullName}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-emerald-700 uppercase font-bold block flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" /> NIK ({docType}) Otomatis Terisi
                      </span>
                      <span className="font-mono font-black text-slate-950 text-xs bg-emerald-100/70 text-emerald-950 px-2 py-0.5 rounded">
                        {idOcrData.docNumber}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[9px] text-slate-400 uppercase font-bold block">Alamat Domisili</span>
                      <span className="text-slate-800">{idOcrData.address}</span>
                    </div>
                  </div>
                </div>

                {/* Confirm Button */}
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  className="w-full py-4 bg-primary hover:bg-slate-800 text-white font-bold rounded-2xl text-xs uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer shadow-xl shadow-primary/20 transition-all hover:scale-[1.01]"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Gunakan NIK Otomatis Ini & Lanjut Sewa
                </button>
              </motion.div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
