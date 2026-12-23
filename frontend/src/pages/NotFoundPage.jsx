import React from 'react';
import { Link } from 'react-router-dom';
import styles from './NotFoundPage.module.css';

const NotFoundPage = () => {
  return (
    <div className="page-wrapper">
      <div className={styles.notFoundContainer}>
        <span className={styles.errorCode}>404</span>
        <h2>Page Not Found</h2>
        <p className={styles.errorMessage}>
          This link may have moved. You can find my work on the portfolio homepage.
        </p>
        <Link to="/" className={styles.backBtn}>
          Back to portfolio
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
