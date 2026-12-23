// Tailwind's content glob (tailwind.config.js) only scans ./src and ./docs,
// so these classes live here (not passed inline) to make sure Tailwind
// actually generates the CSS for them.
//
// The button is only the arrow in "Edit | ▾" (src/refine-theme/doc-page-actions.tsx),
// its own icon and text are hidden, the text stays for screen readers.
module.exports = {
    button: "!h-full !w-8 !justify-center !bg-transparent hover:!bg-gray-100 dark:hover:!bg-gray-700 !text-inherit !rounded-none !rounded-r-[5px] !border-0 !p-0 !shadow-none [&>svg:first-child]:hidden [&>span]:sr-only",
    dropdown:
        "!bg-gray-0 dark:!bg-gray-900 !border !border-gray-300 dark:!border-gray-700 !rounded-lg !shadow-lg",
    dropdownItem:
        "!border-gray-200 dark:!border-gray-700 hover:!bg-gray-100 dark:hover:!bg-gray-700",
};
