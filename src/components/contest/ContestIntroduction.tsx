import { Fragment, memo } from 'react';
import './ContestIntroduction.css';

export default memo(function ContestIntroduction({ value }: { value: string }) {
  const parts = value.split(/(https?:\/\/[^\s<>"']+)/gi);
  return (
    <div className="contest-introduction">
      {parts.map((part, index) => {
        if (index % 2 === 0) return part;
        const url = part.replace(/[.,;!?]+$/, '');
        return (
          <Fragment key={index}>
            <a href={url} target="_blank" rel="noreferrer">
              {url}
            </a>
            {part.slice(url.length)}
          </Fragment>
        );
      })}
    </div>
  );
});
