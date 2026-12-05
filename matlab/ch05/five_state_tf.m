% Transfer function of the five-state model in Example 4.
% ME 3017, Unit 5. Uses the Control System Toolbox (ss, tf).
m1 = 1; m2 = 10; k = 1; b = 5;
A = [0 1 0 0 0;
     -3*k/m1 0 2*k/m1 0 k/m1;
     0 0 0 1 0;
     2*k/m2 0 -4*k/m2 0 0;
     k/b 0 0 0 -k/b];
B = [0; 1/m1; 0; 0; 0];
C = [0 0 1 0 0];
D = 0;

G = tf(ss(A, B, C, D))     % divide the coefficients by 0.04 to match the text
disp("eigenvalues of A:"); disp(eig(A));
