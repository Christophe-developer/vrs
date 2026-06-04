export default function Footer() {
  return (
    <footer className="bg-white border-t border-zinc-200 py-4 px-6 text-center text-xs text-zinc-400">
      &copy; {new Date().getFullYear()} VRS Management System. All rights reserved.
    </footer>
  );
}
