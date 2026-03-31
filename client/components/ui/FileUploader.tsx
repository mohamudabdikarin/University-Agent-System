'use client';
import { useCallback, useState } from 'react';
import { useDropzone, Accept } from 'react-dropzone';
import { Upload, X, FileText, CheckCircle, AlertCircle } from 'lucide-react';

interface FileUploaderProps {
  onFilesChange: (files: File[]) => void;
  accept?: Accept;
  maxFiles?: number;
  maxSizeMB?: number;
  label?: string;
  hint?: string;
  error?: string;
  value?: File[];
}

const DEFAULT_ACCEPT: Accept = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function FileUploader({
  onFilesChange,
  accept = DEFAULT_ACCEPT,
  maxFiles = 5,
  maxSizeMB = 10,
  label,
  hint,
  error,
  value = [],
}: FileUploaderProps) {
  const [files, setFiles] = useState<File[]>(value);
  const [rejectedFiles, setRejectedFiles] = useState<string[]>([]);

  const onDrop = useCallback(
    (accepted: File[], rejected: any[]) => {
      const newFiles = [...files, ...accepted].slice(0, maxFiles);
      setFiles(newFiles);
      onFilesChange(newFiles);

      if (rejected.length > 0) {
        setRejectedFiles(rejected.map((r) => r.file.name));
        setTimeout(() => setRejectedFiles([]), 3000);
      }
    },
    [files, maxFiles, onFilesChange]
  );

  const removeFile = (index: number) => {
    const newFiles = files.filter((_, i) => i !== index);
    setFiles(newFiles);
    onFilesChange(newFiles);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    maxFiles: maxFiles - files.length,
    maxSize: maxSizeMB * 1024 * 1024,
    disabled: files.length >= maxFiles,
  });

  return (
    <div className="space-y-3">
      {label && (
        <p className="text-label-md text-on-surface-variant uppercase tracking-wider">{label}</p>
      )}

      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`dropzone ${isDragActive ? 'drag-over' : ''} ${
          files.length >= maxFiles ? 'opacity-50 cursor-not-allowed' : ''
        }`}
      >
        <input {...getInputProps()} />
        <Upload
          size={28}
          className={isDragActive ? 'text-sapphire' : 'text-on-surface-variant/40'}
        />
        <div className="text-center">
          {isDragActive ? (
            <p className="text-body-md font-medium text-sapphire">Drop files here…</p>
          ) : (
            <>
              <p className="text-body-md font-medium text-on-surface">
                Drag & drop files here, or{' '}
                <span className="text-sapphire underline cursor-pointer">browse</span>
              </p>
              <p className="text-label-md text-on-surface-variant mt-1">
                {hint || `PDF, JPG, PNG · max ${maxSizeMB}MB each · up to ${maxFiles} files`}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Error */}
      {(error || rejectedFiles.length > 0) && (
        <div className="flex items-center gap-2 text-red-600 text-label-md">
          <AlertCircle size={14} />
          {error ||
            `Rejected: ${rejectedFiles.join(', ')} — file too large or unsupported type`}
        </div>
      )}

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              className="flex items-center gap-3 px-4 py-3 bg-surface-low rounded-card"
            >
              <FileText size={16} className="text-sapphire shrink-0" />
              <span className="flex-1 text-body-md truncate font-medium">{file.name}</span>
              <span className="text-label-md text-on-surface-variant shrink-0">
                {formatBytes(file.size)}
              </span>
              <CheckCircle size={14} className="text-emerald-500 shrink-0" />
              <button
                type="button"
                onClick={() => removeFile(idx)}
                className="text-on-surface-variant hover:text-red-500 transition-colors shrink-0 p-0.5 rounded"
                aria-label={`Remove ${file.name}`}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
