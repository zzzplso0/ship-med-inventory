// 화면이 같은 모양을 쓰도록 클래스를 모은다(design 6장). 컴포넌트는 ui.tsx.

export const input =
    'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600';
export const inputSmall =
    'rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600';

export const primaryButton =
    'rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50';
export const secondaryButton =
    'whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50';
export const dangerButton =
    'whitespace-nowrap rounded-md border border-red-400 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50';

export const link = 'text-blue-700 hover:underline';

// 표. 숫자·로트 번호·날짜는 mono로 자릿수를 맞춘다.
export const table = 'w-full border-collapse text-sm';
export const th = 'whitespace-nowrap bg-gray-50 px-4 py-2.5 text-left text-xs font-medium text-gray-500';
export const td = 'border-t border-gray-100 px-4 py-3 align-top';
export const num = 'text-right font-mono tabular-nums';
export const mono = 'font-mono tabular-nums';
