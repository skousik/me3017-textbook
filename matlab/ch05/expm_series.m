% Truncated series for the matrix exponential, compared with expm.
% ME 3017, Unit 5.
A = [0 1; 0 -2];      % sliding puck
t = 4;
N = 4;                % terms kept

partial = eye(2);
term = eye(2);
for k = 1:N
    term = term * (A*t) / k;
    partial = partial + term;
end
disp("series with N terms:"); disp(partial);
disp("exact expm(A*t):"); disp(expm(A*t));
