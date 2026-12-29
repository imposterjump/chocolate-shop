type Props = {
  label: string;
  className?: string;
  multiple?: boolean;
  onPick: (files: File[]) => void;
};

/** Looks like a button and opens the photo library or the camera. iPhones turn their own format into JPEG for this list. */
export function FilePick({ label, className, multiple, onPick }: Props) {
  return (
    <label className={className} data-kind="quiet">
      {label}
      <input
        type="file"
        multiple={multiple}
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={({ target }) => {
          onPick([...(target.files ?? [])]);
          target.value = ''; // so that the same file can be chosen again
        }}
      />
    </label>
  );
}
