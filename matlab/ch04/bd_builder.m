% Solve a block diagram from its signal equations, as the builder does.
% ME 3017, Unit 4. Uses the Symbolic Math Toolbox.
% The equations below are the builder's "Single feedback loop" example.
% Copy the signal equations shown under the builder to solve your own diagram.
syms s U A B C G1 G2

% One equation per block and summer.
eqs = [A == U - C, B == G1*A, C == G2*B];
Y = B;                                   % the signal wired into Y(s)
sol = solve(eqs, [A B C]);
G = simplify(subs(Y, sol) / U);
disp("Y/U ="); disp(G);

% Substitute the block transfer functions.
Gnum = simplify(subs(G, [G1 G2], [10/(s + 2), 1/(s + 5)]));
disp("with the block values:"); disp(Gnum);
[num, den] = numden(Gnum);
disp("poles:"); disp(double(solve(den == 0, s)).');
