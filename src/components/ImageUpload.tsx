import { useState, useCallback } from "react";
import { ImagePlus } from "lucide-react";

interface ImageUploadProps {
  onImageSelect: (file: File, preview: string) => void;
  preview: string | null;
  onClear: () => void;
}

const ImageUpload = ({ onImageSelect, preview, onClear }: ImageUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);

  const readFile = useCallback(
    (file?: File) => {
      if (!file || !file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (ev) => onImageSelect(file, ev.target?.result as string);
      reader.readAsDataURL(file);
    },
    [onImageSelect]
  );

  if (preview) {
    return (
      <div className="relative">
        <img src={preview} alt="Your uploaded image" className="w-full h-64 object-cover rounded-lg" />
        <button
          onClick={onClear}
          className="absolute top-3 right-3 px-3 py-1.5 rounded-md bg-background/85 text-sm text-foreground hover:bg-background transition-colors"
        >
          Choose another
        </button>
      </div>
    );
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        readFile(e.dataTransfer.files[0]);
      }}
      className={`flex h-64 cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border transition-colors focus-within:ring-2 focus-within:ring-ring ${
        isDragging ? "border-primary bg-primary/10" : "border-border bg-foreground/[0.03] hover:border-foreground/40"
      }`}
    >
      <input type="file" accept="image/*" onChange={(e) => readFile(e.target.files?.[0])} className="sr-only" />
      <ImagePlus className="h-6 w-6 text-primary" aria-hidden="true" />
      <div className="text-center">
        <p className="font-medium text-foreground">{isDragging ? "Drop to classify" : "Choose a photo"}</p>
        <p className="mt-1 text-sm text-muted-foreground">or drag it here. JPG, PNG or WEBP.</p>
      </div>
    </label>
  );
};

export default ImageUpload;
