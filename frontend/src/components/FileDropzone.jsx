import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { motion } from "framer-motion";

export default function FileDropzone({ onFileSelected, file }) {
  const onDrop = useCallback(
    (acceptedFiles) => {
      if (acceptedFiles[0]) {
        onFileSelected(acceptedFiles[0]);
      }
    },
    [onFileSelected]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
    },
    multiple: false,
  });

  return (
    <motion.div
      {...getRootProps()}
      whileHover={{ scale: 1.01 }}
      className={`glass cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
        isDragActive ? "border-brand-500 bg-brand-500/20" : "border-white/30"
      }`}
    >
      <input {...getInputProps()} />
      <p className="text-lg font-semibold text-white">Drag and drop your resume PDF</p>
      <p className="mt-2 text-sm text-slate-200">or click to browse file</p>
      {file ? <p className="mt-4 text-sm text-brand-50">Selected: {file.name}</p> : null}
    </motion.div>
  );
}
