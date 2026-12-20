// WepContentBox.tsx
import { Box } from '@mui/material';
import { ReactNode, forwardRef } from 'react';

interface WepContentBoxProps {
  color: string;
  bgColor: string;
  children: ReactNode;
  snap?: boolean;
  noPadding?: boolean;
}

const WepContentBox = forwardRef<HTMLDivElement, WepContentBoxProps>(
  ({ color, bgColor, children, snap = false, noPadding = false }, ref) => {
    return (
      <Box
        ref={ref}
        sx={{
          flex: 1,
          minHeight: 0,
          height: '100%',
          width: '100%',
          overflowY: 'auto',
          scrollSnapType: snap ? 'y mandatory' : 'none',
          scrollBehavior: snap ? 'smooth' : 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          bgcolor: bgColor,
          color,
          py: noPadding ? 0 : 4,
          '@media print': {
            display: 'block',
            height: 'auto',
            overflow: 'visible',
            bgcolor: '#ffffff',
            py: 0,
            scrollSnapType: 'none',
          },
        }}
      >
        {children}
      </Box>
    );
  },
);

export default WepContentBox;
