% Reduce Example 1 by eliminating its intermediate signals.
% ME 3017, Unit 4. Uses the Symbolic Math Toolbox.
syms A B C D E F G1 G2 G3

% One equation per block and summer, read off the diagram.
eqs = [C == A - F, D == G1*C, E == D - B, F == G2*E, B == G3*F];
sol = solve(eqs, [B C D E F]);
disp("B/A ="); disp(simplify(sol.B / A));
