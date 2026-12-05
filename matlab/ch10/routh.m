% Routh's table with a symbolic gain K, including the two special cases.
% ME 3017, Unit 10. Needs the Symbolic Math Toolbox.
syms K real
syms ep positive          % the small number that replaces a zero in the first column

a = [1, 4, 16, 32*(1 + K)];   % coefficients, highest power first
R = routhTable(a, ep)

% The system is stable when every first-column entry is positive.
conditions = R(:, 1) > 0

% Count sign changes for one value of K, letting ep -> 0+.
Kval = 0.5;
first = double(subs(subs(R(:, 1), K, Kval), ep, 1e-9));
fprintf("K = %.2f: %d sign changes in the first column\n", Kval, sum(diff(sign(first)) ~= 0));
roots(double(subs(a, K, Kval)))

function R = routhTable(a, ep)
%ROUTHTABLE  Routh's table for the coefficients a (highest power first).
%   A zero in the first column becomes ep, and a row of zeros becomes the
%   derivative of the auxiliary polynomial from the row above.
n = numel(a) - 1;
m = floor(n/2) + 1;
R = sym(zeros(n + 1, m + 1));
R(1, 1:numel(a(1:2:end))) = a(1:2:end);
R(2, 1:numel(a(2:2:end))) = a(2:2:end);
for i = 2:n + 1
    if i >= 3
        for j = 1:m
            R(i, j) = simplify((R(i-1, 1)*R(i-2, j+1) - R(i-2, 1)*R(i-1, j+1)) / R(i-1, 1));
        end
    end
    p = n - i + 1;                                   % power of s in row i
    if all(isAlways(R(i, :) == 0, "Unknown", "false"))
        R(i, 1:m) = R(i-1, 1:m) .* (p + 1 - 2*(0:m-1));
    elseif isAlways(R(i, 1) == 0, "Unknown", "false")
        R(i, 1) = ep;
    end
end
R = R(:, 1:m);
end
