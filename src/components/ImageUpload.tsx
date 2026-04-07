import { useState, useCallback } from "react";
import { Upload, Image as ImageIcon, X } from "lucide-react";

interface ImageUploadProps {
  onImageSelect: (file: File, preview: string) => void;
  preview: string | null;
  onClear: () => void;
}

const ImageUpload = ({ onImageSelect, preview, onClear }: ImageUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (ev) => onImageSelect(file, ev.target?.result as string);
        reader.readAsDataURL(file);
      }
    },
    [onImageSelect]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => onImageSelect(file, ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="relative">
      {preview ? (
        <div className="relative glass-card p-2 glow-primary">
          <img
            src={preview}
            alt="Upload preview"
            className="w-full h-64 object-cover rounded-lg"
          />
          <button
            onClick={onClear}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-background/80 backdrop-blur-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center h-64 glass-card cursor-pointer transition-all duration-300 ${
            isDragging
              ? "border-primary glow-primary scale-[1.02]"
              : "hover:border-primary/50"
          }`}
        >
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex flex-col items-center gap-4 text-muted-foreground">
            <div className="p-4 rounded-2xl bg-primary/10 border border-primary/20">
              {isDragging ? (
                <ImageIcon className="w-8 h-8 text-primary" />
              ) : (
                <Upload className="w-8 h-8 text-primary" />
              )}
            </div>
            <div className="text-center">
              <p className="text-foreground font-medium">
                {isDragging ? "Drop your image" : "Upload an image"}
              </p>
              <p className="text-sm mt-1">Drag & drop or click to browse</p>
              <p className="text-xs mt-2">Supports JPG, PNG, WEBP</p>
            </div>
          </div>
        </label>
      )}
    </div>
  );
};

export default ImageUpload;
