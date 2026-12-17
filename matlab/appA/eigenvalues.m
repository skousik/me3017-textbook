% Eigenvalues and eigenvectors of a 2-by-2 matrix.
% ME 3017, Appendix A.
A = [0 1; -6 -5];

% eig returns the eigenvectors as the columns of V and the eigenvalues on the diagonal of D.
% MATLAB scales each eigenvector to unit length, so it is a multiple of the one in the text.
[V, D] = eig(A);
for i = 1:size(A, 1)
    v = V(:, i);
    fprintf("lambda = %+.3f, v = (%+.3f, %+.3f), v scaled = (1, %+.3f)\n", ...
        D(i, i), v(1), v(2), v(2)/v(1));
end
fprintf("sum of eigenvalues = %.3f, trace(A) = %.3f\n", trace(D), trace(A));
fprintf("product of eigenvalues = %.3f, det(A) = %.3f\n", prod(diag(D)), det(A));
